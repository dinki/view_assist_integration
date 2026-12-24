"""Spoken and shown text for calendar commands."""

import datetime as dt
from typing import TYPE_CHECKING, Any

from homeassistant.components.calendar import CalendarEvent

if TYPE_CHECKING:
    pass


DAYS = ("MO", "TU", "WE", "TH", "FR", "SA", "SU")


class CalendarSpeech:
    """Builds text from a language pack."""

    def __init__(self, pack: dict[str, Any]) -> None:
        """Initialise."""
        self.pack = pack

    def text(self, key: str, **values: Any) -> str:
        """Return a text with its values filled in."""
        return self.pack["responses"][key].format(**values)

    def answers(self, key: str) -> list[dict[str, Any]]:
        """Return the answers that a question accepts."""
        return self.pack["answers"][key]

    @staticmethod
    def _plain(sentence: str) -> str:
        """Return a sentence in lower case without punctuation at the ends."""
        return sentence.lower().strip(" .,!?")

    def is_cancel(self, sentence: str) -> bool:
        """Tell if an answer calls the whole thing off."""
        return self._plain(sentence) in self.pack["cancel_words"]

    def is_all_day(self, sentence: str) -> bool:
        """Tell if an answer means all day."""
        plain = self._plain(sentence)
        return any(words in plain for words in self.pack["all_day_words"])

    def strip_calendar_words(self, name: str) -> str:
        """Return a calendar name without words such as "my" and "calendar"."""
        words = self._plain(name).replace("’", "'").split()
        while len(words) > 1 and words[0] in self.pack["calendar_words_before"]:
            words.pop(0)
        while len(words) > 1 and words[-1] in self.pack["calendar_words_after"]:
            words.pop()
        return " ".join(words)

    def is_unnamed(self, name: str) -> bool:
        """Tell if a calendar name is only a word such as "my"."""
        return self.strip_calendar_words(name) in (
            "",
            *self.pack["calendar_words_before"],
            *self.pack["calendar_words_after"],
        )

    def join(self, items: list[str], word: str = "and") -> str:
        """Join items as they are spoken in a list."""
        if len(items) < 2:
            return "".join(items)
        return f"{', '.join(items[:-1])} {self.text(word)} {items[-1]}"

    def numbered(self, items: list[str]) -> str:
        """Join items with their number in front."""
        ordinals = self.text("ordinals").split("|")
        return ". ".join(
            f"{number}, {item}" for number, item in zip(ordinals, items, strict=False)
        )

    @staticmethod
    def time(value: dt.datetime, h24: bool) -> str:
        """Return a time such as 3 PM or 15:30."""
        if h24:
            return f"{value.hour}:{value.minute:02}"
        minutes = f":{value.minute:02}" if value.minute else ""
        return f"{value.hour % 12 or 12}{minutes} {'AM' if value.hour < 12 else 'PM'}"

    def date(self, day: dt.date) -> str:
        """Return a date such as Friday, January 5."""
        return self.text(
            "date",
            weekday=self.pack["weekdays"][day.weekday()],
            month=self.pack["months"][day.month - 1],
            day=day.day,
        )

    def day(self, day: dt.date, today: dt.date) -> str:
        """Return a date, with today or tomorrow in front if it is."""
        near = {0: "today", 1: "tomorrow"}.get((day - today).days)
        return f"{self.text(near)}, {self.date(day)}" if near else self.date(day)

    def when(self, event: CalendarEvent, today: dt.date, h24: bool) -> str:
        """Return the day and times of an event."""
        start = event.start_datetime_local
        end = event.end_datetime_local
        day = self.day(start.date(), today)
        if event.all_day:
            last = end.date() - dt.timedelta(days=1)
            if last > start.date():
                return self.text("through", start=day, end=self.date(last))
            return self.text("on_day", day=day)
        return self.text(
            "at_time", day=day, start=self.time(start, h24), end=self.time(end, h24)
        )

    def short_event(self, event: CalendarEvent, h24: bool) -> str:
        """Return an event's title and start time."""
        if event.all_day:
            return self.text("short_all_day", title=event.summary)
        return self.text(
            "short_timed",
            title=event.summary,
            time=self.time(event.start_datetime_local, h24),
        )

    def repeat(self, rrule: str | None) -> str:
        """Return how an event repeats, with a comma in front."""
        if not rrule:
            return ""
        rule = dict(part.split("=") for part in rrule.split(";"))
        number = int(rule.get("INTERVAL", 1))
        single, several = self.pack["repeat"][rule["FREQ"]]
        text = several.format(n=number) if number > 1 else single
        if by_day := rule.get("BYDAY"):
            days = self.join(
                [self.pack["weekdays"][DAYS.index(d)] for d in by_day.split(",")]
            )
            key = "every_weeks_on" if number > 1 else "every_weekday"
            text = self.text(key, n=number, days=days)
        return f", {text}"
