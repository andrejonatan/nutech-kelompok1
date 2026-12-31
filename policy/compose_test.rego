package main

import rego.v1

# --- Skenario Positif (PASS / 0 violations) ---

test_compose_valid if {
    msgs := deny with input as {
        "services": {
            "db": {
                "image": "postgres:16-alpine",
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD-SHELL", "pg_isready"]},
            },
            "app": {
                "build": ".",
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD", "wget", "http://localhost:3000/health"]},
            },
            "nginx": {
                "image": "nginx:1.27-alpine",
                "ports": ["80:80"],
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD", "wget", "http://127.0.0.1:80/nginx-health"]},
            },
        },
    }
    count(msgs) == 0
}

# --- Skenario Negatif (DENY / melanggar policy) ---

test_compose_deny_restricted_ports if {
    msgs := deny with input as {
        "services": {
            "db": {
                "image": "postgres:16-alpine",
                "ports": ["5432:5432"],
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD-SHELL", "pg_isready"]},
            },
            "app": {
                "build": ".",
                "ports": ["3000:3000"],
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD", "wget", "http://localhost:3000/health"]},
            },
        },
    }
    count(msgs) == 2
}

test_compose_deny_missing_healthcheck_and_restart if {
    msgs := deny with input as {
        "services": {
            "worker": {
                "image": "alpine:3.19",
            },
        },
    }
    count(msgs) == 2
}

test_compose_deny_privileged if {
    msgs := deny with input as {
        "services": {
            "nginx": {
                "image": "nginx:1.27-alpine",
                "privileged": true,
                "restart": "unless-stopped",
                "healthcheck": {"test": ["CMD", "wget", "http://127.0.0.1:80/nginx-health"]},
            },
        },
    }
    count(msgs) == 1
}
