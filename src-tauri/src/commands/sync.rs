//! Tauri glue for the sync engine.
//!
//! One worker thread per active workspace owns a [`SyncEngine`]; its sink emits
//! snapshots, journal batches and state transitions to the webview and persists
//! the checkpoint through [`WorkspaceService`]. A generation counter makes a
//! stopped worker harmless even if it is still unwinding: stale sinks neither
//! emit nor write a checkpoint.

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use super::{not_active, not_registered, ws_inaccessible};
use crate::bridge::{BdBridge, BridgeError, BridgeErrorCode, Issue, JournalRecord};
use crate::commands::WorkspaceService;
use crate::sync::{BaselineOutcome, FollowOutcome, SyncConfig, SyncEngine, SyncSink, SyncState};
use crate::util::lock;

pub const EVENT_SNAPSHOT: &str = "sync:snapshot";
pub const EVENT_RECORDS: &str = "sync:records";
pub const EVENT_STATE: &str = "sync:state";
pub const EVENT_CURSOR: &str = "sync:cursor";

/// The export snapshot plus the checkpoint it was taken from.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotEvent {
    pub issues: Vec<Issue>,
    pub since: i64,
}

/// Lightweight cursor reset after a journal truncation retry; `since` is
/// the reseeded floor (`floor - 1`) the consumer must adopt as `lastSeq`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorEvent {
    pub since: i64,
}

struct Running {
    stop: Arc<AtomicBool>,
    bridge: Arc<BdBridge>,
    handle: JoinHandle<()>,
}

/// Owns the active sync worker. Managed by Tauri; commands start/stop it.
pub struct SyncController {
    app: AppHandle,
    /// Incremented whenever a worker starts or stops; sinks compare against it.
    generation: Arc<AtomicU64>,
    running: Mutex<Option<Running>>,
    /// Serialises start/stop: two overlapping commands must not each install a
    /// worker, or the displaced one keeps its bd follow process alive with no
    /// handle left to stop it.
    lifecycle: Mutex<()>,
    /// Held across a checkpoint write. Stopping takes it after bumping the
    /// generation, so a write that already passed its liveness check cannot
    /// land after the next generation begins.
    persist: Arc<Mutex<()>>,
}

impl SyncController {
    pub fn new(app: AppHandle) -> Self {
        Self {
            app,
            generation: Arc::new(AtomicU64::new(0)),
            running: Mutex::new(None),
            lifecycle: Mutex::new(()),
            persist: Arc::new(Mutex::new(())),
        }
    }

    /// Starts a fresh baseline + follow worker for `workspace`.
    ///
    /// The previous worker is invalidated first. Errors here are setup errors
    /// (unknown workspace, bd missing); runtime failures are emitted as
    /// [`SyncState::BdUnavailable`] by the worker.
    pub fn start(&self, workspace: &str) -> Result<(), BridgeError> {
        // The whole transition runs under one lock: a concurrent start would
        // otherwise overwrite the Running slot and orphan the worker it
        // replaced. `stop_locked` is used because this guard is already held.
        let _lifecycle = lock(&self.lifecycle);
        self.stop_locked();

        let service = self.app.state::<WorkspaceService>();
        let snapshot = service.snapshot();
        if snapshot.active.as_deref() != Some(workspace) {
            return Err(not_active(workspace));
        }
        if snapshot.missing.iter().any(|path| path == workspace) {
            return Err(ws_inaccessible(workspace));
        }
        let entry = snapshot
            .config
            .workspaces
            .iter()
            .find(|entry| entry.path == workspace)
            .ok_or_else(|| not_registered(workspace))?;
        let bd_path = service.ready_bd_path()?;
        let since = service
            .checkpoint(workspace, &entry.project_id)
            .map(|checkpoint| checkpoint.seq)
            .unwrap_or(0);

        let bridge = Arc::new(BdBridge::new(bd_path, workspace.to_owned()));
        let stop = Arc::new(AtomicBool::new(false));
        let generation = self.generation.fetch_add(1, Ordering::SeqCst) + 1;
        let sink = TauriSink {
            app: self.app.clone(),
            workspace: workspace.to_owned(),
            generation,
            current: Arc::clone(&self.generation),
            persist: Arc::clone(&self.persist),
            persisted_seq: -1,
        };
        let bridge_thread = Arc::clone(&bridge);
        let stop_thread = Arc::clone(&stop);
        let handle = thread::spawn(move || run_sync(bridge_thread, sink, since, stop_thread));

        *lock(&self.running) = Some(Running {
            stop,
            bridge,
            handle,
        });
        Ok(())
    }

    /// Stops the worker and invalidates its sink. The join happens on a helper
    /// thread so a command never blocks on a backoff sleep or a slow bd read.
    pub fn stop(&self) {
        let _lifecycle = lock(&self.lifecycle);
        self.stop_locked();
    }

    fn stop_locked(&self) {
        self.generation.fetch_add(1, Ordering::SeqCst);
        // The generation is already bumped, so once this lock is free every
        // later write sees the new value and returns. Taking it waits out a
        // checkpoint write that is already in flight.
        drop(lock(&self.persist));
        let running = lock(&self.running).take();
        if let Some(running) = running {
            running.stop.store(true, Ordering::SeqCst);
            running.bridge.interrupt_follow();
            thread::spawn(move || {
                let _ = running.handle.join();
            });
        }
    }
}

/// How many consecutive full rebuilds a worker attempts when the journal
/// keeps losing sequences or truncating before it reports bd as unavailable.
/// A follow stretch that applied new records resets the budget; a rebuild
/// alone does not, or an instantly re-truncating journal would spin forever.
/// (The name predates sharing the budget with truncations.)
const MAX_GAP_REBUILDS: u32 = 3;

#[derive(Debug, PartialEq)]
enum FollowStep {
    Stop,
    Rebuild,
    GiveUp { expected: i64, got: i64 },
    GiveUpTruncated { floor: i64 },
}

/// What the worker does after `follow` returns.
///
/// A gap means bd lost events: the engine documents that the caller must
/// rebuild the baseline. Ending the thread instead leaves the last emitted
/// state on `Healthy`, so the status bar claims "Live" while nothing is
/// syncing. A truncation during follow is the same kind of loss: the
/// baseline entry point already reseeds at the truncation floor, so the
/// worker rebuilds from scratch exactly as for a gap. Rebuilding is bounded
/// so a pathological journal cannot spin.
fn follow_step(outcome: &FollowOutcome, rebuilds: u32) -> FollowStep {
    match outcome {
        FollowOutcome::Gap { .. } if rebuilds < MAX_GAP_REBUILDS => FollowStep::Rebuild,
        FollowOutcome::Gap { expected, got } => FollowStep::GiveUp {
            expected: *expected,
            got: *got,
        },
        FollowOutcome::JournalTruncated { .. } if rebuilds < MAX_GAP_REBUILDS => {
            FollowStep::Rebuild
        }
        FollowOutcome::JournalTruncated { floor } => FollowStep::GiveUpTruncated { floor: *floor },
        // Every other outcome already emitted its own terminal state
        // (stopped, journal disabled, bd unavailable).
        _ => FollowStep::Stop,
    }
}

/// The rebuild budget that applies to the follow outcome just observed.
/// A stretch that applied new records proved the journal usable again, so
/// its budget resets; a stretch that made no progress counts against the
/// consecutive-rebuild bound.
fn effective_rebuilds(rebuilds: u32, progressed: bool) -> u32 {
    if progressed {
        0
    } else {
        rebuilds
    }
}

fn run_sync(bridge: Arc<BdBridge>, mut sink: TauriSink, since: i64, stop: Arc<AtomicBool>) {
    let mut engine = SyncEngine::new(bridge, SyncConfig::default());
    let should_stop = || stop.load(Ordering::SeqCst);
    let mut since = since;
    let mut rebuilds = 0;

    loop {
        if should_stop() {
            return;
        }

        // A non-healthy baseline already emitted its state; the worker has
        // nothing left to follow. The one exception is an unrecovered
        // truncation, whose `recovered: false` state reads as "rebuilding"
        // forever once the worker exits; replace it with an honest terminal
        // unavailable state the user can retry from.
        match engine.baseline(&mut sink, since) {
            BaselineOutcome::Healthy { .. } => {}
            BaselineOutcome::JournalTruncated {
                floor,
                recovered: false,
            } => {
                sink.state(&SyncState::BdUnavailable {
                    error: BridgeError::new(
                        BridgeErrorCode::Internal,
                        format!("journal truncated at floor {floor} and could not be recovered"),
                    ),
                });
                return;
            }
            _ => return,
        }

        let seq_before_follow = engine.last_seq();
        let outcome = engine.follow(&mut sink, should_stop, thread::sleep);
        let budget = effective_rebuilds(rebuilds, engine.last_seq() > seq_before_follow);
        match follow_step(&outcome, budget) {
            FollowStep::Stop => return,
            FollowStep::Rebuild => {
                rebuilds = budget + 1;
                // Rebuild from scratch: the missed sequences are unknown, so
                // the safe cursor is zero; a truncated journal falls back to
                // its floor inside the baseline.
                since = 0;
            }
            FollowStep::GiveUp { expected, got } => {
                sink.state(&SyncState::BdUnavailable {
                    error: BridgeError::new(
                        BridgeErrorCode::Internal,
                        format!(
                            "journal sequence gap at {got} (expected {expected}) survived {MAX_GAP_REBUILDS} rebuilds"
                        ),
                    ),
                });
                return;
            }
            FollowStep::GiveUpTruncated { floor } => {
                // The truncated state emitted by follow reads as rebuilding;
                // the worker is giving up, so say bd unavailable instead.
                sink.state(&SyncState::BdUnavailable {
                    error: BridgeError::new(
                        BridgeErrorCode::Internal,
                        format!(
                            "journal truncated at floor {floor} survived {MAX_GAP_REBUILDS} rebuilds"
                        ),
                    ),
                });
                return;
            }
        }
    }
}

struct TauriSink {
    app: AppHandle,
    workspace: String,
    generation: u64,
    current: Arc<AtomicU64>,
    persist: Arc<Mutex<()>>,
    /// Last seq this sink handed to the checkpoint writer; -1 before any.
    persisted_seq: i64,
}

/// Whether `seq` must be persisted given the last seq already persisted.
/// The same seq written by both `records` and the following `state` call is
/// a duplicate; a rollback to a lower seq (a rebuild that replays fewer
/// events) is a real change and must be written.
fn should_persist(persisted_seq: i64, seq: i64) -> bool {
    persisted_seq != seq
}

impl TauriSink {
    fn alive(&self) -> bool {
        self.generation == self.current.load(Ordering::SeqCst)
    }

    fn persist(&mut self, seq: i64) {
        // The liveness check and the write are one critical section: `stop`
        // bumps the generation and then takes this lock, so a worker from the
        // previous generation can never write a checkpoint afterwards.
        let _guard = lock(&self.persist);
        if !self.alive() || !should_persist(self.persisted_seq, seq) {
            return;
        }
        if let Some(service) = self.app.try_state::<WorkspaceService>() {
            if service.set_checkpoint(&self.workspace, seq) {
                self.persisted_seq = seq;
            }
        }
    }
}

impl SyncSink for TauriSink {
    fn snapshot(&mut self, issues: &[Issue], since: i64) {
        if !self.alive() {
            return;
        }
        let _ = self.app.emit(
            EVENT_SNAPSHOT,
            SnapshotEvent {
                issues: issues.to_vec(),
                since,
            },
        );
    }

    fn cursor(&mut self, since: i64) {
        if !self.alive() {
            return;
        }
        let _ = self.app.emit(EVENT_CURSOR, CursorEvent { since });
    }

    fn records(&mut self, records: &[JournalRecord]) {
        if !self.alive() || records.is_empty() {
            return;
        }
        let _ = self.app.emit(EVENT_RECORDS, records);
        if let Some(last) = records.last() {
            self.persist(last.seq);
        }
    }

    fn state(&mut self, state: &SyncState) {
        if !self.alive() {
            return;
        }
        let _ = self.app.emit(EVENT_STATE, state.clone());
        if let SyncState::Healthy { last_seq, .. } = state {
            self.persist(*last_seq);
        }
    }
}

// ---- Tauri commands -------------------------------------------------------

#[tauri::command(async)]
pub fn sync_start(
    controller: State<'_, SyncController>,
    workspace: String,
) -> Result<(), BridgeError> {
    controller.start(&workspace)
}

#[tauri::command(async)]
pub fn sync_refresh(
    controller: State<'_, SyncController>,
    workspace: String,
) -> Result<(), BridgeError> {
    controller.start(&workspace)
}

#[tauri::command]
pub fn sync_stop(controller: State<'_, SyncController>) {
    controller.stop();
}

#[cfg(test)]
mod tests {
    use super::{
        effective_rebuilds, follow_step, should_persist, FollowStep, EVENT_CURSOR, EVENT_RECORDS,
        EVENT_SNAPSHOT, EVENT_STATE, MAX_GAP_REBUILDS,
    };
    use crate::bridge::{BridgeError, BridgeErrorCode};
    use crate::sync::FollowOutcome;

    fn gap() -> FollowOutcome {
        FollowOutcome::Gap {
            expected: 7,
            got: 9,
        }
    }

    fn truncated() -> FollowOutcome {
        FollowOutcome::JournalTruncated { floor: 12 }
    }

    #[test]
    fn emitted_event_names_match_the_frontend_listener_contract() {
        assert_eq!(EVENT_SNAPSHOT, "sync:snapshot");
        assert_eq!(EVENT_RECORDS, "sync:records");
        assert_eq!(EVENT_STATE, "sync:state");
        assert_eq!(EVENT_CURSOR, "sync:cursor");
    }

    #[test]
    fn the_same_seq_is_not_persisted_twice() {
        assert!(!should_persist(5, 5));
        assert!(!should_persist(-1, -1));
        assert!(!should_persist(0, 0));
    }

    #[test]
    fn a_new_or_rolled_back_seq_must_be_persisted() {
        assert!(should_persist(-1, 0));
        assert!(should_persist(5, 6));
        assert!(should_persist(5, 4), "a rollback is a real change");
        assert!(should_persist(5, 0));
    }

    #[test]
    fn a_gap_asks_for_a_rebuild_while_attempts_remain() {
        for rebuilds in 0..MAX_GAP_REBUILDS {
            assert_eq!(follow_step(&gap(), rebuilds), FollowStep::Rebuild);
        }
    }

    #[test]
    fn a_gap_that_survives_every_rebuild_gives_up_with_the_sequences() {
        assert_eq!(
            follow_step(&gap(), MAX_GAP_REBUILDS),
            FollowStep::GiveUp {
                expected: 7,
                got: 9
            }
        );
    }

    #[test]
    fn terminal_outcomes_stop_without_rebuilding() {
        let cases = [
            FollowOutcome::Stopped,
            FollowOutcome::JournalDisabled,
            FollowOutcome::BdUnavailable(BridgeError::new(BridgeErrorCode::Internal, "boom")),
        ];

        for outcome in cases {
            assert_eq!(follow_step(&outcome, 0), FollowStep::Stop);
        }
    }

    #[test]
    fn a_truncation_during_follow_asks_for_a_rebuild_while_attempts_remain() {
        for rebuilds in 0..MAX_GAP_REBUILDS {
            assert_eq!(follow_step(&truncated(), rebuilds), FollowStep::Rebuild);
        }
    }

    #[test]
    fn a_truncation_that_survives_every_rebuild_gives_up_with_the_floor() {
        assert_eq!(
            follow_step(&truncated(), MAX_GAP_REBUILDS),
            FollowStep::GiveUpTruncated { floor: 12 }
        );
    }

    #[test]
    fn a_productive_follow_stretch_resets_the_rebuild_budget() {
        assert_eq!(effective_rebuilds(MAX_GAP_REBUILDS, true), 0);
        assert_eq!(effective_rebuilds(0, true), 0);
        assert_eq!(
            follow_step(&truncated(), effective_rebuilds(MAX_GAP_REBUILDS, true)),
            FollowStep::Rebuild
        );
    }

    #[test]
    fn consecutive_unproductive_truncations_exhaust_the_bounded_rebuilds() {
        // Mirrors the worker loop: rebuild from scratch after each follow
        // truncation that applied nothing new, then give up honestly.
        let mut rebuilds = 0;
        for _ in 0..MAX_GAP_REBUILDS {
            let budget = effective_rebuilds(rebuilds, false);
            assert_eq!(follow_step(&truncated(), budget), FollowStep::Rebuild);
            rebuilds = budget + 1;
        }
        assert_eq!(
            follow_step(&truncated(), effective_rebuilds(rebuilds, false)),
            FollowStep::GiveUpTruncated { floor: 12 }
        );
    }
}
