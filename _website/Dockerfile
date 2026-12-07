FROM node:24-bookworm-slim AS node
FROM python:3.13-slim-bookworm
WORKDIR /service
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY _website/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY _website /service/website
COPY assets/v2/360/engine.js /service/assets/v2/360/engine.js
COPY assets/v2/360/data /service/assets/v2/360/data
COPY assets/fonts/Vazirmatn-Variable.woff2 /service/assets/fonts/Vazirmatn-Variable.woff2
COPY assets/img/logo-mark.png /service/assets/img/logo-mark.png
COPY assets/vendor/echarts /service/assets/vendor/echarts
COPY assets/design-v3 /service/assets/design-v3
COPY assets/p7/logo-white.webp /service/assets/p7/logo-white.webp
RUN useradd --system --uid 10001 website
USER website
WORKDIR /service/website
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
