FROM python:3.12-slim
# nodejs dibutuhkan yt-dlp untuk membuka link audio YouTube
RUN apt-get update && apt-get install -y --no-install-recommends nodejs ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server/requirements.txt server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt
COPY server server
COPY html html
ENV PORT=8000
EXPOSE 8000
# gthread: banyak pendengar sekaligus tanpa memblokir satu sama lain
# Perbarui yt-dlp saat start (YouTube sering berubah); lewati dengan UPDATE_ON_START=0
CMD ["sh","-c","if [ \"${UPDATE_ON_START:-1}\" = 1 ]; then pip install -q -U yt-dlp ytmusicapi || true; fi; gunicorn -k gthread --threads 16 -w 1 --timeout 120 -b 0.0.0.0:${PORT} --chdir server app:app"]
