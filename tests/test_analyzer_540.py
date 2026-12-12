from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest
from fastapi import HTTPException

MODULE_PATH = (
    Path(__file__).resolve().parents[1]
    / "backend" / "marketing-intelligence" / "api" / "analyzer_service.py"
)
spec = importlib.util.spec_from_file_location("alcance_analyzer", MODULE_PATH)
analyzer = importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(analyzer)


def test_classifies_software_and_detects_campaign_signals():
    entries = [
        {"kind": "title", "text": "Alcance Studio - plataforma de software", "source": "test"},
        {"kind": "h1", "text": "Solução para empresas e profissionais", "source": "test"},
        {"kind": "p", "text": "Assinatura por R$ 149. Aprenda a organizar campanhas.", "source": "test"},
        {"kind": "p", "text": "Saiba mais e fale conosco pelo WhatsApp.", "source": "test"},
        {"kind": "p", "text": "Clientes apresentam depoimentos e avaliações.", "source": "test"},
    ]
    result = analyzer.analyze(entries, "https://example.com", [])
    assert result["product_type"] == "software/aplicativo"
    assert result["intelligence"]["signals"]["publico"]
    assert result["intelligence"]["signals"]["preco"]
    assert result["intelligence"]["signals"]["beneficio"]
    assert result["intelligence"]["signals"]["prova"]
    assert result["intelligence"]["signals"]["cta"]
    assert result["intelligence"]["signals"]["canal"]


def test_classifies_course_and_service():
    course = analyzer.analyze(
        [{"kind": "p", "text": "Curso com aulas e treinamento para alunos."}], None, []
    )
    service = analyzer.analyze(
        [{"kind": "p", "text": "Consultoria e mentoria profissional para empresas."}], None, []
    )
    assert course["product_type"] == "curso digital"
    assert service["product_type"] == "serviço profissional"


def test_public_url_rejects_localhost_and_private_addresses(monkeypatch):
    import socket

    monkeypatch.setattr(
        socket, "getaddrinfo",
        lambda *args, **kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 80))
        ],
    )
    with pytest.raises(analyzer.UnsafeTarget):
        analyzer.public_url("http://localhost")
    with pytest.raises(analyzer.UnsafeTarget):
        analyzer.public_url("http://example.test")


def test_public_url_accepts_public_dns_result(monkeypatch):
    import socket

    monkeypatch.setattr(
        socket, "getaddrinfo",
        lambda *args, **kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 80))
        ],
    )
    assert analyzer.public_url("http://example.com") == "http://example.com"


def test_zip_rejects_invalid_payload():
    with pytest.raises(HTTPException) as exc:
        analyzer.zip_extract(b"not a zip")
    assert exc.value.status_code == 400


def test_health_reports_540():
    result = analyzer.health()
    assert result["status"] == "ok"
    assert result["version"] == "5.4.1"
