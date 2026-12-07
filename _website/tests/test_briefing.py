from briefing import local_brief, provider_notes


def report():
    return {
        "executiveSummary": {"decision": {"code": "gather_evidence", "title": "Collect evidence",
                                         "next": "Review records"}},
        "priorityFindings": [{"id": "F1", "domain": "sales", "critical": True, "severity": 75,
                              "title": "Verify lead time", "validation": ["Check orders"],
                              "evidence": [{"q": "Q1"}]}],
    }


def test_briefing_provider_uses_only_bounded_evidence(monkeypatch):
    captured = {}

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def read(self, cap):
            assert cap == 16385
            return (b'{"observations":[{"title":"Supported","text":"Verify orders",'
                    b'"evidence_ids":["F1"]},{"title":"Fabricated","text":"Unverified",'
                    b'"evidence_ids":["missing"]}]}')

    class Opener:
        def open(self, request, timeout):
            assert timeout == 5
            captured["data"] = request.data
            return Response()

    monkeypatch.setattr("briefing.build_opener", lambda *_: Opener())
    structured = report()
    assert local_brief(structured)["source"] == "rules"
    result = provider_notes("https://example.com/narrate", structured)
    assert len(result) == 1
    assert b"Verify lead time" not in captured["data"]
    assert b"Q1" not in captured["data"]
    assert b"F1" in captured["data"]
