"""A case's expected answers from one CUAD row: the status rules of §4.4 and the owner's
decisions of 2026-12-17.
"""

from __future__ import annotations

from datetime import date

import pytest

from app.families.legal_contracts.expected import build_expected, clause_passages
from app.families.legal_contracts.fields import CUAD_COLUMNS, FIELDS
from app.families.legal_contracts.review import Review, load_reviews, parse_reviews

AS_OF = date(2026, 12, 16)
FILING = date(2015, 2, 1)
NAME = "AcmeCorp_20150201_10-K_EX-10.1_1_EX-10.1_Supply Agreement.pdf"
KEPT = {NAME: Review(True, True, True, "Renews each year unless notice is given.")}


def _row(**answers: str) -> dict[str, str]:
    row = {column: "" for column in CUAD_COLUMNS}
    row.update(
        {
            "Parties-Answer": 'Acme Corp ("Seller"); Beta Inc. ("Buyer")',
            "Agreement Date-Answer": "1/2/15",
            "Governing Law-Answer": "Delaware",
            "Expiration Date-Answer": "12/31/16",
            "Renewal Term": "['shall renew for successive one-year terms']",
            "Renewal Term-Answer": "successive 1 year",
            "Notice Period To Terminate Renewal": "['ninety (90) days prior to expiry']",
            "Notice Period To Terminate Renewal- Answer": "90 days",
            "Termination For Convenience-Answer": "No",
            "Cap On Liability-Answer": "Yes",
        }
    )
    row.update({column.replace("_", " "): value for column, value in answers.items()})
    return row


def _build(row: dict[str, str], reviews: dict[str, Review] | None = None):  # type: ignore[no-untyped-def]
    return build_expected(row, NAME, FILING, KEPT if reviews is None else reviews, AS_OF)


def test_a_kept_renewal_is_derived() -> None:
    built = _build(_row())
    assert built.group == "derived"
    assert built.review_state == "kept"
    expected = built.expected
    assert list(expected) == [field.id for field in FIELDS]
    assert expected["parties"] == {"status": "stated", "value": ["Acme Corp", "Beta Inc."]}
    assert expected["agreement_date"] == {"status": "stated", "value": "2015-01-02"}
    assert expected["governing_law"] == {"status": "stated", "value": "Delaware"}
    assert expected["effective_date"] == {
        "status": "unlabelled",
        "reason": "CUAD has no answer for this field.",
    }
    assert expected["renewal_term"] == {"status": "stated", "value": {"months": 12}}
    assert expected["notice_period"] == {
        "status": "stated",
        "value": {"amount": 90, "unit": "day"},
    }
    assert expected["termination_for_convenience"] == {"status": "stated", "value": False}
    deadline = expected["notice_deadline"]
    assert deadline["status"] == "derived"
    assert deadline["value"] == "2027-10-02"
    assert deadline["review"] == "Renews each year unless notice is given."
    assert deadline["calculation"][-1] == "→ Answer: 2027-10-02"


def test_labels_raw_keeps_cuad_word_for_word() -> None:
    built = _build(_row())
    assert set(built.labels_raw) == set(CUAD_COLUMNS)
    assert built.labels_raw["Renewal Term"] == ["shall renew for successive one-year terms"]
    assert built.labels_raw["Renewal Term-Answer"] == "successive 1 year"


def test_no_renewal_expects_null() -> None:
    built = _build(
        _row(**{"Renewal Term-Answer": "", "Notice Period To Terminate Renewal- Answer": ""})
    )
    assert built.group == "no_renewal"
    assert built.review_state is None
    for item in ("renewal_term", "notice_period", "notice_deadline"):
        entry = built.expected[item]
        assert entry["status"] == "not_stated"
        assert entry["value"] is None
        assert entry["reason"]


def test_a_notice_without_a_renewal_is_unlabelled() -> None:
    built = _build(_row(**{"Renewal Term-Answer": ""}))
    assert built.expected["notice_period"]["status"] == "stated"
    assert built.expected["notice_deadline"] == {
        "status": "unlabelled",
        "reason": "CUAD labels a notice period but no renewal term.",
    }
    assert built.group == "other"


def test_a_renewal_without_a_notice_is_unlabelled() -> None:
    built = _build(_row(**{"Notice Period To Terminate Renewal- Answer": ""}))
    assert built.expected["notice_period"]["status"] == "unlabelled"
    assert built.expected["notice_deadline"]["status"] == "unlabelled"
    assert built.group == "other"


def test_limited_renewals_are_unlabelled() -> None:
    built = _build(_row(**{"Renewal Term-Answer": "3 successive 1 year"}))
    renewal = built.expected["renewal_term"]
    assert renewal == {"status": "stated", "value": {"months": 12}, "limit": 3}
    deadline = built.expected["notice_deadline"]
    assert deadline["status"] == "unlabelled"
    assert "at most 3 times" in deadline["reason"]
    assert built.review_state is None
    assert built.group == "renews"


@pytest.mark.parametrize(
    ("answer", "reason"),
    [
        ("perpetual", "There is no full expiration date to count from."),
        ("", "There is no full expiration date to count from."),
        ("[]/[]/2016", "There is no full expiration date to count from."),
    ],
)
def test_no_full_expiration_is_unlabelled(answer: str, reason: str) -> None:
    built = _build(_row(**{"Expiration Date-Answer": answer}))
    assert built.expected["notice_deadline"] == {"status": "unlabelled", "reason": reason}
    assert built.group == "renews"


def test_an_unreviewed_deadline_is_unlabelled() -> None:
    built = _build(_row(), reviews={})
    assert built.review_state == "not_reviewed"
    assert built.expected["notice_deadline"]["status"] == "unlabelled"
    assert "Not reviewed" in built.expected["notice_deadline"]["reason"]
    assert built.group == "renews"


@pytest.mark.parametrize(
    ("review", "words"),
    [
        (Review(False, True, True, "Renewal needs both parties."), "does not renew automatically"),
        (Review(True, False, True, "Either party, at any time."), "not counted back"),
        (Review(True, True, False, "Two renewals only."), "limited number of times"),
        (Review(True, True, True, "Clause unclear.", problem="sixty 90 days"), "sixty 90 days"),
    ],
)
def test_a_review_that_is_not_kept(review: Review, words: str) -> None:
    built = _build(_row(), reviews={NAME: review})
    assert built.review_state == "not_kept"
    reason = built.expected["notice_deadline"]["reason"]
    assert reason.startswith("Not used: ")
    assert words in reason
    assert review.note in reason


def test_fewer_than_two_parties_is_unlabelled() -> None:
    built = _build(_row(**{"Parties-Answer": 'Acme Corp ("Seller")'}))
    assert built.expected["parties"]["status"] == "unlabelled"


def test_a_two_digit_year_without_a_filing_date_is_unlabelled() -> None:
    built = build_expected(_row(), NAME, None, KEPT, AS_OF)
    assert built.expected["agreement_date"]["status"] == "unlabelled"
    assert built.expected["notice_deadline"]["status"] == "unlabelled"


@pytest.mark.parametrize(
    ("raw", "want"),
    [
        ("", []),
        ("['one', 'two']", ["one", "two"]),
        ('["it\'s here"]', ["it's here"]),
        ("not a list", "not a list"),
        ("[1, 2]", "[1, 2]"),
    ],
)
def test_clause_passages(raw: str, want: list[str] | str) -> None:
    assert clause_passages(raw) == want


def test_review_file() -> None:
    reviews = load_reviews()
    assert len(reviews) == 66
    assert sum(review.keep for review in reviews.values()) == 42
    assert all(review.note for review in reviews.values())


def test_review_file_rules() -> None:
    with pytest.raises(ValueError, match="has no counted_from_end, unlimited"):
        parse_reviews({"a.pdf": {"automatic": True, "note": "missing fields"}})
    assert parse_reviews({"_about": "text"}) == {}
