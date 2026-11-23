FROM php:8.3-cli-alpine

RUN docker-php-ext-install pdo_sqlite \
    && apk add --no-cache coreutils su-exec

RUN adduser -D -u 10001 -s /sbin/nologin sarasbox \
    && mkdir -p /opt/saras

COPY docker/web-runner.php docker/web-request.php /opt/saras/

WORKDIR /opt/saras
EXPOSE 8081
CMD ["php", "-S", "0.0.0.0:8081", "/opt/saras/web-runner.php"]
