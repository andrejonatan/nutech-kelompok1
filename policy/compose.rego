package main

import rego.v1

is_compose if {
    is_object(input.services)
}

# 1. Melarang service database ('db') dan backend ('app') mengekspos ports langsung ke host
restricted_services := {"db", "app"}

deny contains msg if {
    is_compose
    some name, svc in input.services
    name in restricted_services
    svc.ports
    count(svc.ports) > 0
    msg := sprintf("Service '%s' dilarang mengekspos 'ports' langsung ke host publik.", [name])
}

# 2. Mewajibkan setiap service memiliki healthcheck
deny contains msg if {
    is_compose
    some name, svc in input.services
    not svc.healthcheck
    msg := sprintf("Service '%s' wajib memiliki konfigurasi 'healthcheck'.", [name])
}

# 3. Mewajibkan setiap service memiliki restart policy
deny contains msg if {
    is_compose
    some name, svc in input.services
    not svc.restart
    msg := sprintf("Service '%s' wajib memiliki 'restart' policy (misal: 'unless-stopped').", [name])
}

# 4. Melarang mode privileged: true
deny contains msg if {
    is_compose
    some name, svc in input.services
    svc.privileged == true
    msg := sprintf("Service '%s' dilarang berjalan dalam mode 'privileged: true'.", [name])
}
