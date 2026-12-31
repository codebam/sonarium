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

  fun nextIdleChecks(musicActive: Boolean, idleChecks: Int): Int =
    if (musicActive) 0 else idleChecks + 1

  /**
   * [idleChecks] is the count before this poll tick. Four consecutive quiet
   * checks (3 seconds at 750 ms) mean the other app has really finished rather
   * than merely buffering.
   */
  fun resumePollDecision(
    nowMs: Long,
    deadlineMs: Long,
    userPaused: Boolean,
    pausedForFocus: Boolean,
    musicActive: Boolean,
    idleChecks: Int,
    requiredIdleChecks: Int = REQUIRED_IDLE_CHECKS,
  ): FocusResumePollDecision {
    if (userPaused || !pausedForFocus) return FocusResumePollDecision.STOP
    if (nowMs > deadlineMs) return FocusResumePollDecision.GIVE_UP
    if (musicActive) return FocusResumePollDecision.WAIT
    if (idleChecks + 1 >= requiredIdleChecks) return FocusResumePollDecision.REQUEST_FOCUS
    return FocusResumePollDecision.WAIT
  }
}
