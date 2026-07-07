FROM eclipse-temurin:17-jre
WORKDIR /lavalink
COPY Lavalink.jar .
COPY application-docker.yml application.yml
EXPOSE 2333
CMD ["java", "-jar", "Lavalink.jar"]
