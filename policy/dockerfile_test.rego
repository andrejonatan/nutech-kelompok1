package main

import rego.v1

# --- Skenario Positif (PASS / 0 violations) ---

test_dockerfile_valid_non_root if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "user", "Value": ["appuser"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) == 0
}

test_dockerfile_valid_unprivileged if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "from", "Value": ["nginxinc/nginx-unprivileged:1.27-alpine"]},
        {"Cmd": "copy", "Value": ["--from=builder /app/dist /usr/share/nginx/html"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:8080/"]},
    ]
    count(msgs) == 0
}

# --- Skenario Negatif (DENY / melanggar policy) ---

test_dockerfile_deny_latest_tag if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:latest"]},
        {"Cmd": "user", "Value": ["appuser"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) == 1
}

test_dockerfile_deny_no_tag if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node"]},
        {"Cmd": "user", "Value": ["appuser"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) == 1
}

test_dockerfile_deny_missing_user if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) == 1
}

test_dockerfile_deny_root_user if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "user", "Value": ["root"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) >= 1
}

test_dockerfile_deny_missing_healthcheck if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "user", "Value": ["appuser"]},
    ]
    count(msgs) == 1
}

test_dockerfile_deny_add_instruction if {
    msgs := deny with input as [
        {"Cmd": "from", "Value": ["node:20-alpine"]},
        {"Cmd": "user", "Value": ["appuser"]},
        {"Cmd": "add", "Value": ["https://example.com/file.tar.gz /app/"]},
        {"Cmd": "healthcheck", "Value": ["CMD wget -q http://localhost:3000/health"]},
    ]
    count(msgs) == 1
}
