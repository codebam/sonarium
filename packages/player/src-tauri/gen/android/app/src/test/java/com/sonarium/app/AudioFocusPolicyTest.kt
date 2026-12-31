package com.sonarium.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AudioFocusPolicyTest {
  @Test
  fun mapsFocusRequestOutcomesToStartDecisions() {
    assertEquals(
      FocusStartDecision.START_PLAYBACK,
      AudioFocusPolicy.startDecision(FocusRequestOutcome.GRANTED),
    )
    assertEquals(
      FocusStartDecision.WAIT_FOR_GAIN,
      AudioFocusPolicy.startDecision(FocusRequestOutcome.DELAYED),
    )
    assertEquals(
      FocusStartDecision.REJECT_REQUEST,
      AudioFocusPolicy.startDecision(FocusRequestOutcome.REFUSED),
    )
  }

  @Test
  fun ignoresStaleGainAfterFocusWasAbandoned() {
    assertFalse(AudioFocusPolicy.shouldAcceptGain(focusRequested = false, focusHeld = false))
    assertTrue(AudioFocusPolicy.shouldAcceptGain(focusRequested = true, focusHeld = false))
    assertTrue(AudioFocusPolicy.shouldAcceptGain(focusRequested = false, focusHeld = true))
  }

  @Test
  fun transientLossDoesNotResumeAfterUserPaused() {
    assertTrue(AudioFocusPolicy.shouldResumeOnGain(resumeOnFocusGain = true, userPaused = false))
    assertFalse(AudioFocusPolicy.shouldResumeOnGain(resumeOnFocusGain = true, userPaused = true))
    assertFalse(AudioFocusPolicy.shouldResumeOnGain(resumeOnFocusGain = false, userPaused = false))
  }

  @Test
  fun transientLossOnlyPausesWantedPlayback() {
    assertTrue(AudioFocusPolicy.shouldPauseForTransientLoss(wantsPlayback = true, userPaused = false))
    assertFalse(AudioFocusPolicy.shouldPauseForTransientLoss(wantsPlayback = true, userPaused = true))
    assertFalse(AudioFocusPolicy.shouldPauseForTransientLoss(wantsPlayback = false, userPaused = false))
  }

  @Test
  fun resumePollWaitSequenceNeedsFourQuietChecks() {
    val deadline = 10_000L
    assertEquals(
      FocusResumePollDecision.WAIT,
      AudioFocusPolicy.resumePollDecision(0, deadline, false, true, false, idleChecks = 0),
    )
    assertEquals(
      FocusResumePollDecision.WAIT,
      AudioFocusPolicy.resumePollDecision(750, deadline, false, true, false, idleChecks = 1),
    )
    assertEquals(
      FocusResumePollDecision.WAIT,
      AudioFocusPolicy.resumePollDecision(1_500, deadline, false, true, false, idleChecks = 2),
    )
    assertEquals(
      FocusResumePollDecision.REQUEST_FOCUS,
      AudioFocusPolicy.resumePollDecision(2_250, deadline, false, true, false, idleChecks = 3),
    )
  }

  @Test
  fun resumePollResetsWhileOtherMediaIsActive() {
    assertEquals(
      FocusResumePollDecision.WAIT,
      AudioFocusPolicy.resumePollDecision(0, 10_000L, false, true, musicActive = true, idleChecks = 3),
    )
    assertEquals(0, AudioFocusPolicy.nextIdleChecks(musicActive = true, idleChecks = 3))
    assertEquals(1, AudioFocusPolicy.nextIdleChecks(musicActive = false, idleChecks = 0))
  }

  @Test
  fun resumePollStopsOnUserPauseOrDeadline() {
    assertEquals(
      FocusResumePollDecision.STOP,
      AudioFocusPolicy.resumePollDecision(0, 10_000L, userPaused = true, pausedForFocus = true, musicActive = false, idleChecks = 3),
    )
    assertEquals(
      FocusResumePollDecision.STOP,
      AudioFocusPolicy.resumePollDecision(0, 10_000L, userPaused = false, pausedForFocus = false, musicActive = false, idleChecks = 3),
    )
    assertEquals(
      FocusResumePollDecision.GIVE_UP,
      AudioFocusPolicy.resumePollDecision(10_001L, 10_000L, userPaused = false, pausedForFocus = true, musicActive = false, idleChecks = 3),
    )
  }
}
