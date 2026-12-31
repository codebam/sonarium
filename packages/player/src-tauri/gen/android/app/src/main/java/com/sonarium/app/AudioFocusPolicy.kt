package com.sonarium.app

/**
 * Pure audio-focus decisions used by SonariumMediaService. Android's
 * AudioManager callbacks and the delayed-gain poll are wired in the service;
 * keeping the branching here makes the edge cases testable on the JVM.
 */
enum class FocusRequestOutcome {
  GRANTED,
  DELAYED,
  REFUSED,
}

enum class FocusStartDecision {
  START_PLAYBACK,
  WAIT_FOR_GAIN,
  REJECT_REQUEST,
}

enum class FocusResumePollDecision {
  STOP,
  WAIT,
  REQUEST_FOCUS,
  GIVE_UP,
}

object AudioFocusPolicy {
  const val REQUIRED_IDLE_CHECKS = 4
  const val RETRY_DELAY_MS = 2_000L
  const val CALL_POLL_DELAY_MS = 1_000L

  fun startDecision(outcome: FocusRequestOutcome): FocusStartDecision = when (outcome) {
    FocusRequestOutcome.GRANTED -> FocusStartDecision.START_PLAYBACK
    FocusRequestOutcome.DELAYED -> FocusStartDecision.WAIT_FOR_GAIN
    FocusRequestOutcome.REFUSED -> FocusStartDecision.REJECT_REQUEST
  }

  /** A stale GAIN callback after abandon must not re-arm focus ownership. */
  fun shouldAcceptGain(focusRequested: Boolean, focusHeld: Boolean): Boolean =
    focusRequested || focusHeld

  fun shouldResumeOnGain(resumeOnFocusGain: Boolean, userPaused: Boolean): Boolean =
    resumeOnFocusGain && !userPaused

  fun shouldPauseForTransientLoss(wantsPlayback: Boolean, userPaused: Boolean): Boolean =
    wantsPlayback && !userPaused

  /**
   * Music pauses instead of ducking over another app's video or call. Android
   * still gets the chance to hand focus back through GAIN.
   */
  fun shouldPauseForCanDuck(wantsPlayback: Boolean, userPaused: Boolean): Boolean =
    wantsPlayback && !userPaused

  /** A call or voice route must never be interrupted by the focus poll. */
  fun isCallActive(audioMode: Int, bluetoothScoOn: Boolean): Boolean =
    audioMode != android.media.AudioManager.MODE_NORMAL || bluetoothScoOn

  fun nextIdleChecks(musicActive: Boolean, idleChecks: Int): Int =
    if (musicActive) 0 else idleChecks + 1

  /**
   * [idleChecks] is the count before this poll tick. Four consecutive quiet
   * checks (3 seconds at 750 ms) mean the other app has really finished rather
   * than merely buffering. During a call the poll only watches for the end of
   * the call and never asks for focus.
   */
  fun resumePollDecision(
    nowMs: Long,
    deadlineMs: Long,
    userPaused: Boolean,
    pausedForFocus: Boolean,
    musicActive: Boolean,
    idleChecks: Int,
    callActive: Boolean = false,
    requiredIdleChecks: Int = REQUIRED_IDLE_CHECKS,
  ): FocusResumePollDecision {
    if (userPaused || !pausedForFocus) return FocusResumePollDecision.STOP
    if (callActive) return FocusResumePollDecision.WAIT
    if (nowMs > deadlineMs) return FocusResumePollDecision.GIVE_UP
    if (musicActive) return FocusResumePollDecision.WAIT
    if (idleChecks + 1 >= requiredIdleChecks) return FocusResumePollDecision.REQUEST_FOCUS
    return FocusResumePollDecision.WAIT
  }

  fun resumePollDelayMs(
    decision: FocusResumePollDecision,
    callActive: Boolean = false,
  ): Long = when (decision) {
    FocusResumePollDecision.WAIT -> if (callActive) CALL_POLL_DELAY_MS else 750L
    FocusResumePollDecision.REQUEST_FOCUS -> 0L
    FocusResumePollDecision.GIVE_UP -> 0L
    FocusResumePollDecision.STOP -> 0L
  }
}
