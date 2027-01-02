"""A game where players guess a secret number, and hear if it is higher or lower."""

import asyncio
import contextlib
from time import monotonic
from typing import Any, override

from .answers import simplify
from .secret_numbers import SecretNumber, get_range
from .session import GRACE_SECONDS, READ_TIMEOUT, GamePaused, GameSession

# For a number that is guessed at once. Each wrong guess costs one point
MAX_POINTS = 10
MIN_POINTS = 1
CELEBRATE_SECONDS = 6


def get_points(guesses: int) -> int:
    """Return the points for finding a number."""
    return max(MIN_POINTS, MAX_POINTS + 1 - guesses)


def read_number(sentence: str, values: dict[str, int]) -> int | None:
    """Return the last number in a sentence, such as "57" or "fifty seven"."""
    number = None
    for word in simplify(sentence).split():
        value = int(word) if word.isdecimal() else values.get(word)
        if value is None:
            continue
        if number and value in (100, 1000):
            number *= value
        elif number and (
            (number % 100 == 0 and value < 100)
            or (number % 100 >= 20 and number % 10 == 0 and 0 < value < 10)
        ):
            number += value
        else:
            number = value
    return number


class NumberSession(GameSession):
    """Lets a player guess until the number is found or the time is up."""

    _points_per_round = MAX_POINTS

    @override
    async def _play_round(self, item: SecretNumber, number: int, total: int) -> None:
        """Play one turn."""
        player = self._turn
        low, high = get_range(self.plugin)
        self._forget_actions()
        await self._show(
            "guess",
            number=number,
            total=total,
            low=low,
            high=high,
            hint="",
            current=item.guesses[-1] if item.guesses else (low + high) // 2,
            **self._describe(item, low, high),
        )
        speech = self._say_text("say_think", low=low, high=high)
        if len(self._players) > 1:
            speech = f"{self._say_text('say_turn', player=player.name)} {speech}"

        result = "time_up"
        while (guess := await self._get_guess(speech, low, high)) is not None:
            item.guesses.append(guess)
            if guess == item.secret:
                result = "right"
                break
            hint = "higher" if item.secret > guess else "lower"
            await self._show(
                current=guess, hint=hint, heard="", **self._describe(item, low, high)
            )
            speech = self._say_text(f"say_{hint}", guess=guess)

        count = len(item.guesses)
        points = get_points(count) if result == "right" else 0
        player.score += points
        await self._show(
            result=result,
            current=item.secret,
            hint="",
            heard="",
            points=points,
            **self._describe(item, low, high),
        )
        key = "say_first_try" if result == "right" and count == 1 else f"say_{result}"
        speech = self._say_text(key, answer=item.secret, count=count, points=points)
        # This turn is over, so an alarm or a call pauses the next one
        with contextlib.suppress(GamePaused):
            sound = "right" if result == "right" else "time_up"
            await self._wait(self._play(speech, sound), CELEBRATE_SECONDS)

    async def _get_guess(self, speech: str, low: int, high: int) -> int | None:
        """Say something, then return a guess, or nothing if the time is up."""
        if not self.plugin.settings.get("read_question", True):
            speech = ""
        self._ends_at = None
        await self._wait_until_idle()
        self._listen(speech)
        read_end = monotonic() + READ_TIMEOUT
        try:
            while True:
                self._check_paused()
                # A number that was touched
                if (action := self._take_action()) and action[0] == "guess":
                    if action[1].isdecimal() and low <= int(action[1]) <= high:
                        return int(action[1])
                now = monotonic()
                is_heard = self._listening is not None and self._listening.done()
                # The time starts once the speaking is over
                if self._ends_at is None and (
                    is_heard or now > read_end or self._is_microphone_open
                ):
                    self._ends_at = now + self._seconds
                    self.send()
                # A number that was said
                if is_heard and (heard := self._take_heard()):
                    values = self._text["words"].get("values") or {}
                    guess = read_number(heard, values)
                    if guess is not None and low <= guess <= high:
                        return guess
                    await self._show(heard=heard)
                if self._ends_at is not None:
                    if now > self._ends_at + (GRACE_SECONDS if self._listening else 0):
                        return None
                    if not self._listening and now < self._ends_at:
                        self._listen()
                await asyncio.sleep(0.1)
        finally:
            self._ends_at = None
            await self._stop_listening()

    @staticmethod
    def _describe(item: SecretNumber, low: int, high: int) -> dict[str, Any]:
        """Return what the number line shows."""
        hints = {
            guess: "higher" if item.secret > guess else "lower"
            for guess in item.guesses
            if guess != item.secret
        }
        # The numbers that are still possible
        first = max((g + 1 for g, hint in hints.items() if hint == "higher"), default=low)
        last = min((g - 1 for g, hint in hints.items() if hint == "lower"), default=high)
        return {
            "guesses": len(item.guesses),
            "numbers": [
                {
                    "value": value,
                    "hint": hints.get(value, ""),
                    "is_possible": first <= value <= last,
                }
                for value in range(low, high + 1)
            ],
        }
