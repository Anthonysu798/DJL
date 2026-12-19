# Throwaway SSH host for the machine install e2e (never a real server).
# Build with --build-arg BASE=ubuntu:24.04 or debian:12.
ARG BASE=ubuntu:24.04
FROM ${BASE}
RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    openssh-server curl ca-certificates procps tar gzip coreutils libatomic1 sudo iproute2 \
  && rm -rf /var/lib/apt/lists/*
# djl: no sudo (the install and tools tests). ops: sudo with a password (the remote desktop tests;
# the password is a fixture for this throwaway container only). root: key login whose session
# carries root's bus and runtime folder, like a systemd host's root login does.
RUN useradd -m -s /bin/bash djl \
  && passwd -l djl \
  && useradd -m -s /bin/bash -G sudo ops \
  && echo 'ops:djl-e2e-sudo-only' | chpasswd \
  && for u in djl ops; do mkdir -p /home/$u/.ssh && chmod 700 /home/$u/.ssh && chown $u:$u /home/$u/.ssh; done \
  && mkdir -p -m 700 /root/.ssh /run/user/0 \
  && mkdir -p /run/sshd \
  && ssh-keygen -A \
  && printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\nAllowUsers djl ops root\n' > /etc/ssh/sshd_config.d/djl.conf \
  && printf 'Match User root\n  SetEnv XDG_RUNTIME_DIR=/run/user/0 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/0/bus\n' >> /etc/ssh/sshd_config
EXPOSE 22
CMD ["/usr/sbin/sshd", "-D", "-e"]
