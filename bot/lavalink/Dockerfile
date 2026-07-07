FROM eclipse-temurin:17-jre AS download
WORKDIR /tmp
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*
RUN curl -sL -o Lavalink.jar "https://github.com/lavalink-devs/Lavalink/releases/download/4.2.2/Lavalink.jar"

FROM eclipse-temurin:17-jre
WORKDIR /lavalink
COPY --from=download /tmp/Lavalink.jar .
COPY application-docker.yml application.yml
EXPOSE 2333
CMD ["java", "-jar", "Lavalink.jar"]
