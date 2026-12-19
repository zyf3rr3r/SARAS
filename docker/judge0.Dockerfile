ARG BASE_IMAGE=judge0/judge0:1.13.1
FROM ${BASE_IMAGE}

# On Linux cgroups v2 (Docker Desktop WSL2, Ubuntu 22.04+, Debian 12+), Judge0 1.13.1
# enforces memory limits via isolate RLIMIT_AS. Bound OpenJDK 13 virtual address space
# reservations (G1GC + 1 GiB CompressedClassSpace) so student Java submissions compile
# and execute reliably within SARAS's strict 512 MiB memory_limit.
USER root
RUN mv /usr/local/openjdk13/bin/javac /usr/local/openjdk13/bin/javac.real \
    && mv /usr/local/openjdk13/bin/java /usr/local/openjdk13/bin/java.real \
    && printf '#!/bin/sh\nexec /usr/local/openjdk13/bin/javac.real -J-XX:+UseSerialGC -J-XX:CompressedClassSpaceSize=32m -J-XX:ReservedCodeCacheSize=32m -J-Xmx128m "$@"\n' > /usr/local/openjdk13/bin/javac \
    && printf '#!/bin/sh\nexec /usr/local/openjdk13/bin/java.real -XX:+UseSerialGC -XX:CompressedClassSpaceSize=32m -XX:ReservedCodeCacheSize=32m -Xmx128m "$@"\n' > /usr/local/openjdk13/bin/java \
    && chmod 0755 /usr/local/openjdk13/bin/javac /usr/local/openjdk13/bin/java
USER judge0
