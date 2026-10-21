FROM alpine:3.20

RUN apk add --no-cache \
    python3 \
    openjdk17-jre-headless \
    openjdk17-jdk \
    gcc \
    musl-dev \
    bash

RUN adduser -D -u 10001 -s /sbin/nologin sarasbox

USER sarasbox
WORKDIR /tmp
