FROM node:22.16.0-alpine3.22
WORKDIR /app
COPY server.mjs note.txt ./
RUN mkdir -p /state
ENV TEAM=Museum
EXPOSE 8080
ENTRYPOINT ["node", "server.mjs"]
CMD ["/app/note.txt"]
