import rego.v1
import main

pod_spec := input.spect if {
    input.kind == "Pod"
}

pod_spec := input.spec.template.spec if {
    input.kind in {
        "Deployment",
        "StatefulSet",
        "DaemonSet",
        "Job",
        "ReplicaSet",
    }
}

pod_spec := input.spec.jobTemplate.spec.template.spec if {
    input.kind == "Cronjob"
}

containers contains container if {
    some container in pod_spec.containers
}

containers contains container if {
    some container object.get(
        pod_spec, "initContainers", []
    )
}

deny contains msg if {
    some container in containers
    security := object.get(
        container, "securityContext", {}
    )
    object.get(security, "privileged", false)
    msg := sprintf(
        "%s: privileged container %s is forbidden",
        [input.metada.name, container.name]
    )
}

deny contains msg if {
    object.get(pod_spec, "hostNetwork", false)
    msg := "Host networking is forbidden"
}

deny contains msg if {
    object.get(pod_spec, "hostPID", false)
    msg := "Host PID namespace is forbidden"
}

deny contains msg if {
    object.get(pod_spec, "hostIPC", false)
    msg := "Host IPC namespace is forbidden"
}

deny contains msg if {
    some volume in object.get(
        pod_spec, "volumes", []
    )
    volume.hostPath
    msg := "HostPath volumes are forbidden"
}

deny contains msg if {
    some container in containers
    endswith(container.image, ":latest")
    msg := sprintf(
        "Mutable latest image tag: %s",
        [container.image]
    )
}

deny contains msg if {
    some container in containers
    security := object.get(
        container, "securityContext", {}
    )
    object.get(
        security,
        "allowPrivilegeEscalation",
        true
    ) != false
    msg := sprintf(
        "%s must disable privilege escalation",
        [container.name]
    )
}

deny contains msg if {
    input.kind == "Service"
    object.get(input.spec, "type", "ClusterIP") == "NodePort"
    msg := "NodePort services are forbidden"
}

