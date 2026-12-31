package main

import rego.v1

is_dockerfile if {
    is_array(input)
}

# 1. Melarang penggunaan tag :latest pada instruksi FROM
deny contains msg if {
    is_dockerfile
    some i
    input[i].Cmd == "from"
    val := split(input[i].Value[0], ":")
    count(val) > 1
    lower(val[1]) == "latest"
    msg := sprintf("Image '%s' dilarang menggunakan tag ':latest'. Gunakan versi tag yang spesifik.", [input[i].Value[0]])
}

# 2. Melarang penggunaan FROM tanpa tag versi eksplisit (kecuali 'scratch')
deny contains msg if {
    is_dockerfile
    some i
    input[i].Cmd == "from"
    image := input[i].Value[0]
    lower(image) != "scratch"
    not contains(image, ":")
    not contains(image, "@sha256:")
    msg := sprintf("Image '%s' wajib menyertakan tag versi eksplisit (bukan implicit latest).", [image])
}

# 3. Mewajibkan user non-root (eksplisit USER bukan root, atau image nginx-unprivileged)
has_non_root_user if {
    some i
    input[i].Cmd == "user"
    user := lower(input[i].Value[0])
    user != "root"
    user != "0"
}

uses_unprivileged_image if {
    from_cmds := [cmd | some cmd in input; cmd.Cmd == "from"]
    last_from := from_cmds[count(from_cmds) - 1]
    contains(lower(last_from.Value[0]), "unprivileged")
}

deny contains msg if {
    is_dockerfile
    not has_non_root_user
    not uses_unprivileged_image
    msg := "Dockerfile wajib menjalankan container dengan USER non-root (atau menggunakan base image unprivileged)."
}

# 4. Melarang USER root eksplisit
deny contains msg if {
    is_dockerfile
    some i
    input[i].Cmd == "user"
    user := lower(input[i].Value[0])
    user in {"root", "0"}
    msg := "Penggunaan 'USER root' atau 'USER 0' dilarang demi keamanan container."
}

# 5. Mewajibkan instruksi HEALTHCHECK
has_healthcheck if {
    some i
    input[i].Cmd == "healthcheck"
}

deny contains msg if {
    is_dockerfile
    not has_healthcheck
    msg := "Dockerfile wajib memiliki instruksi HEALTHCHECK."
}

# 6. Melarang instruksi ADD (disarankan gunakan COPY)
deny contains msg if {
    is_dockerfile
    some i
    input[i].Cmd == "add"
    msg := "Hindari instruksi 'ADD'. Gunakan 'COPY' untuk menyalin file lokal secara aman."
}
