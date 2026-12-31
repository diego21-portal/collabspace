package main

import rego.v1

test_secure_pod if {
    count(deny) == 0 with input as {
        "kind": "Pod",
        "metadata": {"name": "secure"},
        "spec": {
            "containers": [{
                "name": "api",
                "image": "collabspace:1.0.0",
                "securityContext": {
                    "privileged": false,
                    "allowPrivilegeEscalation": false
                }
            }]
        }
    }
}

test_privileged_container_rejected if {
    count(deny) > 0 with input as {
        "kind": "Pod",
        "metadata": {"name": "insecure"},
        "spec": {
            "containers": [{
                "name": "api",
                "image": "collabspace:1.0.0",
                "securityContext": {
                    "privileged": true,
                    "allowPrivilegeEscalation": false
                }
            }]
        }
    }
}

test_latest_image_rejected if {
    count(deny) > 0 with input as {
        "kind": "Pod",
        "metadata": {"name": "mutable"},
        "spec": {
            "containers": [{
                "name": "api",
                "image": "collabspace:latest",
                "securityContext": {
                    "allowPrivilegeEscalation": false
                }
            }]
        }
    }
}

test_host_network_rejected if {
    count(deny) > 0 with input as {
        "kind": "Pod",
        "metadata": {"name": "host-network"},
        "spec": {
            "hostNetwork": true,
            "containers": []
        }
    }
}

test_nodeport_rejected if {
    count(deny) > 0 with input as {
        "kind": "Service",
        "spec": {
            "type": "NodePort"
        }
    }
}