services:
  frontend:
    image: ${REGISTRY}/${IMAGE_NAME}-frontend:latest
    ports:
      - "5678:80"
    restart: unless-stopped
    depends_on:
      - backend

  backend:
    image: ${REGISTRY}/${IMAGE_NAME}-backend:latest
    ports:
      - "5679:3000"
    volumes:
      - uploads:/app/uploads
      - data:/app/data
    environment:
      - NODE_ENV=production
      - PORT=3000
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s

volumes:
  uploads:
  data:
