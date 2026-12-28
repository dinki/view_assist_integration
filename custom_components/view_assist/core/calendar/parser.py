"""Parser for spoken calendar requests.

Finds the day, time, length and repeat in a request. What is left is the title.
Each part is taken from its last match, so "lunch at Noon Cafe at 1" keeps its title.
English only.
"""

import datetime as dt
import re
from calendar import monthrange
from dataclasses import dataclass

WEEKDAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
]
MONTHS = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
]
UNITS = {
    "a": 1,
    "an": 1,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
}
TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "ninety": 90}
ORDINALS = {
    "first": 1,
    "second": 2,
    "third": 3,
    "fourth": 4,
    "fifth": 5,
    "sixth": 6,
    "seventh": 7,
    "eighth": 8,
    "ninth": 9,
    "tenth": 10,
    "eleventh": 11,
    "twelfth": 12,
    "thirteenth": 13,
    "fourteenth": 14,
    "fifteenth": 15,
    "sixteenth": 16,
    "seventeenth": 17,
    "eighteenth": 18,
    "nineteenth": 19,
    "twentieth": 20,
    "thirtieth": 30,
}
REPEAT_UNITS = {
    "day": "DAILY",
    "week": "WEEKLY",
    "month": "MONTHLY",
    "year": "YEARLY",
    "daily": "DAILY",
    "weekly": "WEEKLY",
    "monthly": "MONTHLY",
    "yearly": "YEARLY",
    "annually": "YEARLY",
}
# Bare hours from here to 11 are taken as morning, the others as afternoon
FIRST_MORNING_HOUR = 7
DEFAULT_PERIOD_DAYS = 7

_ONES = "|".join(sorted(UNITS, key=len, reverse=True))
_TENS = "|".join(TENS)
_NUMBER = rf"(?:\d+|(?:{_TENS})(?:[- ](?:{_ONES}))?|{_ONES})"
_HOUR = r"(?:2[0-3]|1\d|0?\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)"
_MINUTE = (
    r"(?::[0-5]\d|\s(?:[0-5]\d|oh\sfive|(?:twenty|thirty|forty|fifty)(?:[- ]five)?"
    r"|ten|fifteen)\b)"
)
_MERIDIEM = (
    r"(?:\s?(?:a\.?\s?m\b\.?|p\.?\s?m\b\.?)"
    r"|\s(?:in the (?:morning|afternoon|evening)|at night))"
)
_WEEKDAY = "|".join(WEEKDAYS)
_MONTH = "|".join(MONTHS) + "|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec"
_ORDINAL_WORD = (
    rf"(?:(?:twenty|thirty)[- ](?:{'|'.join(list(ORDINALS)[:9])})|{'|'.join(ORDINALS)})"
)
_DAY_NUMBER = rf"(?:\d{{1,2}}(?:st|nd|rd|th)?|{_ORDINAL_WORD})"
_PART_OF_DAY = r"(?:\s(?P<part>morning|afternoon|evening|night)\b)?"
_LENGTH = (
    rf"(?:(?P<half>half an? hour|half hour)"
    rf"|(?P<n1>{_NUMBER})(?P<n1half> and a half)?[- ](?P<u1>minute|min|hour|day|week)s?"
    rf"(?P<u1half> and a half)?(?:(?: and)? (?P<n2>{_NUMBER})[- ]minutes?)?)\b"
)


def _time(name: str) -> str:
    """Return a clock time pattern with its groups named for this position."""
    return (
        rf"(?:(?P<word{name}>noon|midday|midnight)\b"
        rf"|(?:(?P<past{name}>half|a quarter|quarter|{_NUMBER})(?: minutes?)?"
        rf"\s(?P<dir{name}>past|after|to|before|till)\s)?"
        rf"(?P<hour{name}>{_HOUR})(?P<min{name}>{_MINUTE})?"
        rf"(?:\s?o'?\s?clock)?(?P<mer{name}>{_MERIDIEM})?(?![\w:]))"
    )


_RANGE = re.compile(
    rf"\b(?P<lead>from|between|at)?\s*\b{_time('a')}\s?(?:to|until|till|and|-|–)\s?{_time('b')}",
    re.IGNORECASE,
)
_AT_TIME = re.compile(rf"(?:\b(?:at|from|around)\s|@\s?){_time('a')}", re.IGNORECASE)
_BARE_TIME = re.compile(rf"\b(?:for\s)?{_time('a')}", re.IGNORECASE)
_IN_TIME = re.compile(
    rf"\bin\s(?P<n>{_NUMBER}|half an)\s(?P<u>minute|hour)s?\b", re.IGNORECASE
)
_LENGTH_FOR = re.compile(rf"\b(?:for|lasting)\s(?:about\s)?{_LENGTH}", re.IGNORECASE)
# "in 3 weeks" and "2 weeks from monday" are dates, not lengths
_LENGTH_BARE = re.compile(
    rf"(?<!\bin )\b{_LENGTH}(?:[- ]long)?\b(?! from\b)", re.IGNORECASE
)
_ALL_DAY = re.compile(r"\b(?:as\s)?(?:an?\s)?all[- ]day(?:\slong)?\b", re.IGNORECASE)
_EVERY = re.compile(
    rf"\b(?:repeating\s|on\s)?(?:every|each)\s(?:(?P<other>other|second)\s|(?P<n>{_NUMBER})\s)?"
    rf"(?:(?P<unit>day|week|month|year)s?|(?P<workday>weekday|work\s?day)s?"
    rf"|(?P<days>(?:{_WEEKDAY})(?:(?:,? and |, | )(?:{_WEEKDAY}))*))\b{_PART_OF_DAY}",
    re.IGNORECASE,
)
_ADVERB = re.compile(
    r"\b(?:repeating\s)?(?P<unit>daily|weekly|monthly|yearly|annually)\s*(?=\||$)",
    re.IGNORECASE,
)
_NUMERIC_DATE = re.compile(
    r"(?<![\d/-])(?:(?P<y1>20\d\d)-(?P<m1>\d\d?)-(?P<d1>\d\d?)(?:T(?=\d\d:)|(?![\d/-]\d))"
    r"|(?P<m2>\d\d?)/(?P<d2>\d\d?)(?:/(?P<y2>20\d\d|\d\d))?(?![\d/-]\d|\s(?:hour|day)))",
    re.IGNORECASE,
)
_ON = r"(?:\b(?:on|for|starting|beginning|starting on)\s)?"
_DATES = [
    re.compile(
        rf"{_ON}\b(?P<n>{_NUMBER})\sweeks?\sfrom\s(?P<from>today|tomorrow|{_WEEKDAY})\b{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"{_ON}\b(?:the\s)?(?P<rel>day after tomorrow|tomorrow|today|tonight)\b{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"{_ON}\b(?:(?:{_WEEKDAY}),?\s(?:the\s)?)?(?P<month>{_MONTH})\.?\s(?:the\s)?"
        rf"(?P<day>{_DAY_NUMBER})\b(?:,?\s(?P<year>20\d\d)\b)?{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"{_ON}\b(?:(?:{_WEEKDAY}),?\s)?(?:the\s)?(?P<day>{_DAY_NUMBER})\s(?:of\s)?"
        rf"(?P<month>{_MONTH})\b(?:,?\s(?P<year>20\d\d)\b)?{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"\b(?:on|for|starting)\s(?:(?:{_WEEKDAY}),?\s)?the\s(?P<day>\d{{1,2}}(?:st|nd|rd|th))\b",
        re.IGNORECASE,
    ),
    re.compile(rf"\bin\s(?P<n>{_NUMBER})\s(?P<unit>day|week|month)s?\b", re.IGNORECASE),
    re.compile(
        rf"{_ON}\b(?P<which>this|next|this coming|coming)\s(?P<wd>{_WEEKDAY})\b{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"\b(?:on|for|starting|starting on)\s(?P<wd>{_WEEKDAY})\b{_PART_OF_DAY}",
        re.IGNORECASE,
    ),
    re.compile(rf"\b(?P<wd>{_WEEKDAY})\b{_PART_OF_DAY}", re.IGNORECASE),
]
_PERIOD = re.compile(
    r"\b(?:for\s)?(?:the\s)?(?:(?P<which>this|next)\s(?P<unit>weekend|week|month)"
    r"|(?:rest of the|this|coming up)\s?(?P<rest>week)?)\b",
    re.IGNORECASE,
)
_NAMED = re.compile(
    r"^(?:.*?\s)?(?:event|appointment|meeting|entry|reminder)s?\s(?:named|called|titled)\s(?P<t>.+)$",
    re.IGNORECASE,
)
_EVENT_FOR = re.compile(
    r"^(?:calendar\s)?(?:event|entry)\s(?:for|about)\s(?P<t>.+)$", re.IGNORECASE
)
_LEADING = re.compile(
    r"^(?:(?:a|an|the|my|our|new|another|named|called)\s)+", re.IGNORECASE
)
_DANGLING = re.compile(
    r"\s(?:at|on|for|from|in|to|and|starting|beginning)$", re.IGNORECASE
)
_DANGLING_START = re.compile(r"^(?:at|on|for|from|in|to|and)\s", re.IGNORECASE)
_NO_TITLE = re.compile(
    r"^(?:(?:a|an|the|my|new)\s?)*(?:calendar\s)?(?:event|entry|appointment|something|it)?$",
    re.IGNORECASE,
)


@dataclass
class EventRequest:
    """The parts of an event found in a request. None means not given."""

    title: str = ""
    day: dt.date | None = None
    time: dt.time | None = None
    length: dt.timedelta | None = None
    all_day: bool = False
    rrule: str | None = None


@dataclass
class Period:
    """A span of days to look at."""

    start: dt.date
    days: int = 1
    is_default: bool = False


def _number(text: str) -> int:
    """Convert digits or number words to a number."""
    text = text.lower().strip()
    if text.isdigit():
        return int(text)
    return sum(TENS.get(w) or UNITS.get(w, 0) for w in re.split(r"[- ]", text))


def _day_number(text: str) -> int:
    """Convert a spoken day of the month to a number."""
    text = text.lower().strip()
    if digits := re.match(r"\d+", text):
        return int(digits.group())
    return sum(ORDINALS.get(w) or TENS.get(w, 0) for w in re.split(r"[- ]", text))


def _is_morning(meridiem: str) -> bool | None:
    """Tell morning from afternoon, or return None if it was not said."""
    text = re.sub(r"[.\s]", "", meridiem or "").lower()
    if not text:
        return None
    return text in ("am", "morning", "inthemorning")


def _clock(match: re.Match, name: str, part: str | None = None) -> dt.time:
    """Build a time from the named groups of a match."""
    groups = match.groupdict()
    if word := groups[f"word{name}"]:
        return dt.time(0 if word.lower() == "midnight" else 12)

    hour = _number(groups[f"hour{name}"])
    minute = 0
    if text := groups[f"min{name}"]:
        minute = _number(text.lower().replace(":", "").replace("oh ", "").strip())

    morning = _is_morning(groups[f"mer{name}"])
    if morning is None:
        morning = _is_morning(part)
    if hour <= 12:
        if morning is None:
            morning = FIRST_MORNING_HOUR <= hour <= 11
            hour = hour % 12 + (0 if morning else 12) if hour else 0
        else:
            hour = hour % 12 + (0 if morning else 12)

    if past := groups[f"past{name}"]:
        past = past.lower()
        minutes = 30 if past == "half" else 15 if "quarter" in past else _number(past)
        if groups[f"dir{name}"].lower() in ("to", "before", "till"):
            minutes = -minutes
        total = (hour * 60 + minute + minutes) % (24 * 60)
        return dt.time(total // 60, total % 60)
    return dt.time(hour, minute)


def _has_time_marker(match: re.Match, name: str) -> bool:
    """Tell if a match can only be a time, not just a number."""
    groups = match.groupdict()
    return bool(
        groups[f"word{name}"]
        or groups[f"mer{name}"]
        or ":" in (groups[f"min{name}"] or "")
        or "clock" in match.group().lower()
    )


def _next_weekday(start: dt.date, weekday: int) -> dt.date:
    """Return the first such weekday on or after a date."""
    return start + dt.timedelta(days=(weekday - start.weekday()) % 7)


def _add_months(day: dt.date, months: int) -> dt.date:
    """Add months, keeping within the length of the month."""
    month = day.month - 1 + months
    year, month = day.year + month // 12, month % 12 + 1
    return dt.date(year, month, min(day.day, monthrange(year, month)[1]))


def _resolve_date(match: re.Match, today: dt.date) -> dt.date | None:
    """Convert a date match to a date, or None if there is no such day."""
    groups = match.groupdict()
    if origin := groups.get("from"):
        origin = origin.lower()
        if origin in WEEKDAYS:
            start = _next_weekday(today + dt.timedelta(days=1), WEEKDAYS.index(origin))
        else:
            start = today + dt.timedelta(days=origin == "tomorrow")
        return start + dt.timedelta(weeks=_number(groups["n"]))
    if rel := groups.get("rel"):
        days = {"tomorrow": 1, "day after tomorrow": 2}.get(rel.lower(), 0)
        return today + dt.timedelta(days=days)
    if weekday := groups.get("wd"):
        index = WEEKDAYS.index(weekday.lower())
        if (groups.get("which") or "").lower() == "next":
            next_monday = today + dt.timedelta(days=7 - today.weekday())
            return next_monday + dt.timedelta(days=index)
        return _next_weekday(today + dt.timedelta(days=1), index)
    if unit := groups.get("unit"):
        number = _number(groups["n"])
        if unit.lower() == "month":
            return _add_months(today, number)
        return today + dt.timedelta(days=number * (7 if unit.lower() == "week" else 1))

    day = _day_number(groups["day"])
    try:
        if month_name := groups.get("month"):
            month = [m[:3] for m in MONTHS].index(month_name[:3].lower()) + 1
            if year := groups.get("year"):
                return dt.date(int(year), month, day)
            date = dt.date(today.year, month, day)
            return date if date >= today else dt.date(today.year + 1, month, day)
        date = today.replace(day=1)
        for _ in range(12):
            if (
                day <= monthrange(date.year, date.month)[1]
                and date.replace(day=day) >= today
            ):
                return date.replace(day=day)
            date = _add_months(date, 1)
    except ValueError:
        return None
    return None


def _spell_date(match: re.Match) -> str:
    """Write a date such as 2026-12-28 or 12/28 as it would be spoken."""
    month, day = int(match["m1"] or match["m2"]), int(match["d1"] or match["d2"])
    if not 1 <= month <= 12 or not 1 <= day <= 31:
        return match.group()
    year = match["y1"] or match["y2"] or ""
    year = f"20{year}" if len(year) == 2 else year
    return f" {MONTHS[month - 1]} {day} {year} "


class _Text:
    """The request, with the parts that were understood cut out."""

    def __init__(self, text: str) -> None:
        text = _NUMERIC_DATE.sub(_spell_date, text)
        self.text = f" {' '.join(text.split())} "

    def last(self, pattern: re.Pattern, accept=None) -> re.Match | None:
        """Return the last match, without removing it."""
        matches = [m for m in pattern.finditer(self.text) if not accept or accept(m)]
        return matches[-1] if matches else None

    def cut(self, match: re.Match) -> None:
        """Remove a match, leaving a mark in its place."""
        self.text = f"{self.text[: match.start()]} | {self.text[match.end() :]}"
        self.text = re.sub(r"\s+", " ", self.text)

    def take(self, pattern: re.Pattern, accept=None) -> re.Match | None:
        """Return the last match and remove it."""
        if match := self.last(pattern, accept):
            self.cut(match)
        return match


def _take_repeat(text: _Text) -> tuple[str | None, list[int], str | None]:
    """Take a repeat. Returns the rule, its weekdays and the part of the day."""
    if match := text.take(_EVERY):
        interval = 2 if match["other"] else _number(match["n"]) if match["n"] else 1
        suffix = f";INTERVAL={interval}" if interval > 1 else ""
        if match["unit"]:
            rule = f"FREQ={REPEAT_UNITS[match['unit'].lower()]}{suffix}"
            return rule, [], match["part"]
        if match["workday"]:
            days = [0, 1, 2, 3, 4]
        else:
            days = [
                i for i, name in enumerate(WEEKDAYS) if name in match["days"].lower()
            ]
        by_day = ",".join(WEEKDAYS[i][:2].upper() for i in days)
        return f"FREQ=WEEKLY{suffix};BYDAY={by_day}", days, match["part"]
    if match := text.take(_ADVERB):
        return f"FREQ={REPEAT_UNITS[match['unit'].lower()]}", [], None
    return None, [], None


def _to_length(match: re.Match) -> dt.timedelta:
    """Convert a length match to a duration."""
    if match["half"]:
        return dt.timedelta(minutes=30)
    number = _number(match["n1"]) + (0.5 if match["n1half"] or match["u1half"] else 0)
    unit = match["u1"].lower()
    minutes = {"minute": 1, "min": 1, "hour": 60, "day": 1440, "week": 10080}[unit]
    extra = _number(match["n2"]) if match["n2"] else 0
    return dt.timedelta(minutes=number * minutes + extra)


def _take_date(text: _Text, today: dt.date) -> tuple[dt.date | None, str | None]:
    """Take the date and the part of the day said with it."""
    for pattern in _DATES:
        match = text.last(pattern)
        if match and (date := _resolve_date(match, today)):
            text.cut(match)
            groups = match.groupdict()
            part = groups.get("part")
            if (groups.get("rel") or "").lower() == "tonight":
                part = "night"
            return date, part
    return None, None


def _clean_title(text: str) -> str:
    """Return what is left of the request as a title."""
    parts = []
    for part in text.split("|"):
        part = part.strip(" ,.")
        while (cleaned := _DANGLING.sub("", f" {part}").strip(" ,.")) != part:
            part = cleaned
        if part.lower() not in (
            "at",
            "on",
            "for",
            "from",
            "in",
            "to",
            "and",
            "a",
            "an",
        ):
            parts.append(part)
    title = " ".join(p for p in parts if p)
    title = _DANGLING_START.sub("", title)
    title = _LEADING.sub("", title)
    if match := _NAMED.match(title) or _EVENT_FOR.match(title):
        title = match["t"]
    if _NO_TITLE.match(title):
        return ""
    return title[:1].upper() + title[1:]


def parse_event(sentence: str, now: dt.datetime) -> EventRequest:
    """Find the parts of an event in a sentence."""
    request = EventRequest()
    text = _Text(sentence)
    today = now.date()

    request.all_day = text.take(_ALL_DAY) is not None
    request.rrule, repeat_days, repeat_part = _take_repeat(text)

    end: dt.time | None = None
    time_range = text.take(
        _RANGE,
        lambda m: (
            (m["lead"] or "").lower() in ("from", "between")
            or _has_time_marker(m, "a")
            or _has_time_marker(m, "b")
        ),
    )
    if not time_range and (match := text.take(_LENGTH_FOR) or text.take(_LENGTH_BARE)):
        request.length = _to_length(match)

    if match := text.take(_IN_TIME):
        minutes = 30 if match["n"].lower() == "half an" else _number(match["n"])
        if match["u"].lower() == "hour" and match["n"].lower() != "half an":
            minutes *= 60
        start = now + dt.timedelta(minutes=minutes)
        request.day, request.time = (
            start.date(),
            start.time().replace(second=0, microsecond=0, tzinfo=None),
        )

    if request.day is None:
        request.day, part = _take_date(text, today)
        part = part or repeat_part
    else:
        part = None

    said_half_of_day = part is not None
    if time_range:
        start_part = part
        if not _is_said(time_range, "a") and _is_said(time_range, "b"):
            start_part = time_range["merb"] or part
        request.time = _clock(time_range, "a", start_part)
        end = _clock(time_range, "b", part)
        if (
            not _is_said(time_range, "a")
            and _is_said(time_range, "b")
            and request.time >= end
        ):
            request.time = request.time.replace(hour=(request.time.hour + 12) % 24)
        if not _is_said(time_range, "b") and end <= request.time and end.hour < 12:
            end = end.replace(hour=end.hour + 12)
        said_half_of_day = said_half_of_day or _is_said(time_range, "a")
        said_half_of_day = said_half_of_day or _is_said(time_range, "b")
        request.length = dt.timedelta(
            minutes=(
                (end.hour * 60 + end.minute)
                - (request.time.hour * 60 + request.time.minute)
            )
            % (24 * 60)
        )
    elif request.time is None and (
        match := text.take(_AT_TIME)
        or text.take(_BARE_TIME, lambda m: _has_time_marker(m, "a"))
    ):
        request.time = _clock(match, "a", part)
        said_half_of_day = said_half_of_day or _is_said(match, "a")

    if request.length and request.length % dt.timedelta(days=1) == dt.timedelta(0):
        request.all_day = request.all_day or request.time is None
    if request.all_day:
        request.time = None
        if request.length and request.length < dt.timedelta(days=1):
            request.length = None

    _settle_day(request, now, repeat_days, said_half_of_day)
    request.title = _clean_title(text.text)
    return request


def _is_said(match: re.Match, name: str) -> bool:
    """Tell if morning or afternoon was clear from the time itself."""
    groups = match.groupdict()
    if groups[f"word{name}"] or groups[f"mer{name}"]:
        return True
    return _number(groups[f"hour{name}"]) > 12


def _settle_day(
    request: EventRequest, now: dt.datetime, repeat_days: list[int], said: bool
) -> None:
    """Move the start to the first moment that fits the request."""
    today = now.date()
    clock = now.time().replace(tzinfo=None)

    is_today = request.day == today or (request.day is None and not request.rrule)
    if request.time and is_today and request.time <= clock and not said:
        later = request.time.replace(hour=(request.time.hour + 12) % 24)
        if later > clock:
            request.time = later

    if request.day is None:
        daily = (request.rrule or "").startswith("FREQ=DAILY")
        if request.time or repeat_days or daily:
            passed = request.time is not None and request.time <= clock
            request.day = today + dt.timedelta(days=passed)
    if request.day and repeat_days:
        while request.day.weekday() not in repeat_days:
            request.day += dt.timedelta(days=1)


def parse_time(sentence: str, now: dt.datetime) -> EventRequest:
    """Find a time in an answer, where a bare number is enough."""
    text = sentence.strip()
    if re.match(rf"^{_HOUR}\b", text, re.IGNORECASE):
        text = f"at {text}"
    return parse_event(text, now)


def parse_length(sentence: str) -> dt.timedelta | None:
    """Find a length in an answer, where a bare number means minutes."""
    match = _LENGTH_BARE.search(sentence)
    if match:
        return _to_length(match)
    if re.fullmatch(_NUMBER, sentence.strip(" ."), re.IGNORECASE):
        return dt.timedelta(minutes=_number(sentence.strip(" .")))
    return None


def parse_period(sentence: str | None, now: dt.datetime) -> tuple[Period, str]:
    """Find the days asked about. Returns them and the rest of the sentence."""
    today = now.date()
    text = _Text(sentence or "")
    if (match := text.last(_PERIOD)) and match["unit"]:
        text.cut(match)
        is_next = match["which"].lower() == "next"
        unit = match["unit"].lower()
        monday = today - dt.timedelta(days=today.weekday())
        if unit == "week":
            start = monday + dt.timedelta(days=7) if is_next else today
            period = Period(start, 7 if is_next else 7 - today.weekday())
        elif unit == "weekend":
            saturday = monday + dt.timedelta(days=12 if is_next else 5)
            start = max(saturday, today)
            period = Period(start, (saturday - start).days + 2)
        else:
            start = _add_months(today.replace(day=1), 1) if is_next else today
            period = Period(
                start, monthrange(start.year, start.month)[1] - start.day + 1
            )
        return period, _clean_title(text.text)

    day, _ = _take_date(text, today)
    if day:
        return Period(day), _clean_title(text.text)
    return Period(today, DEFAULT_PERIOD_DAYS, is_default=True), _clean_title(text.text)
