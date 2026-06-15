FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build --workspace=apps/web
EXPOSE 3000
CMD ["npm", "start", "--workspace=apps/web"]
