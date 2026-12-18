// Sensor de temperatura e humidade da sala para o dashboardmobile.
//
// Lê um SHT31 (ou DHT22) e disponibiliza as leituras de duas formas:
//   HTTP -> http://192.168.0.80/dados  devolve {"temperatura":21.4,"humidade":58.0}
//   MQTT -> (opcional) publica a mesma mensagem no tópico casa/sala/sensor
//
// Bibliotecas (Arduino IDE > Ferramentas > Gerir Bibliotecas):
//   - Adafruit SHT31 Library              (se usares SHT31)
//   - DHT sensor library + Adafruit Unified Sensor   (se usares DHT22)
//   - PubSubClient (Nick O'Leary)          (só se usares MQTT)

#include <WiFi.h>
#include <WebServer.h>
#include "config.h"

#ifdef SENSOR_SHT31
  #include <Wire.h>
  #include <Adafruit_SHT31.h>
  Adafruit_SHT31 sensor = Adafruit_SHT31();
#endif
#ifdef SENSOR_DHT22
  #include <DHT.h>
  DHT sensor(PINO_DHT, DHT22);
#endif
#ifdef USAR_MQTT
  #include <PubSubClient.h>
  WiFiClient wifiMqtt;
  PubSubClient mqtt(wifiMqtt);
#endif

WebServer web(PORTA_WEB);
float temperatura = NAN, humidade = NAN;
unsigned long ultimaLeitura = 0;

void ligarWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
#ifdef IP_FIXO
  WiFi.config(IPAddress(IP_ESP32), IPAddress(IP_ROUTER), IPAddress(MASCARA), IPAddress(DNS));
#endif
  WiFi.begin(WIFI_NOME, WIFI_PASSWORD);
  Serial.printf("A ligar ao Wi-Fi %s", WIFI_NOME);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.printf("\nLigado! IP: %s\n", WiFi.localIP().toString().c_str());
}

String json() {
  char msg[80];
  snprintf(msg, sizeof(msg), "{\"temperatura\":%.1f,\"humidade\":%.1f}", temperatura, humidade);
  return String(msg);
}

void responderDados() {
  web.sendHeader("Access-Control-Allow-Origin", "*");
  if (isnan(temperatura)) {
    web.send(503, "application/json", "{\"erro\":\"sem leitura\"}");
  } else {
    web.send(200, "application/json", json());
  }
}

void responderInicio() {
  web.send(200, "text/html; charset=utf-8",
    "<h1>Sensor da sala</h1><p>Leitura atual: <a href='/dados'>/dados</a></p><pre>" + json() + "</pre>");
}

#ifdef USAR_MQTT
void ligarMqtt() {
  if (mqtt.connected()) return;
  String id = "sensor-sala-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (mqtt.connect(id.c_str())) Serial.println("MQTT ligado");
}
#endif

void ler() {
  float t = sensor.readTemperature();
  float h = sensor.readHumidity();
  if (isnan(t) || isnan(h)) {
    Serial.println("Leitura inválida do sensor");
    return;
  }
  temperatura = t;
  humidade = h;
  Serial.printf("Leitura: %s\n", json().c_str());
#ifdef USAR_MQTT
  ligarMqtt();
  if (mqtt.connected()) mqtt.publish(MQTT_TOPICO, json().c_str(), true);
#endif
}

void setup() {
  Serial.begin(115200);
  delay(200);
#ifdef SENSOR_SHT31
  // ESP32 DevKit: SDA = GPIO21, SCL = GPIO22
  if (!sensor.begin(0x44)) Serial.println("SHT31 não encontrado! Verifica os fios (SDA=21, SCL=22).");
#endif
#ifdef SENSOR_DHT22
  sensor.begin();
#endif
  ligarWifi();
  web.on("/", responderInicio);
  web.on("/dados", responderDados);
  web.begin();
#ifdef USAR_MQTT
  mqtt.setServer(MQTT_SERVIDOR, MQTT_PORTA);
#endif
  ler();
}

void loop() {
  ligarWifi();
  web.handleClient();
#ifdef USAR_MQTT
  mqtt.loop();
#endif
  if (millis() - ultimaLeitura >= INTERVALO_MS) {
    ultimaLeitura = millis();
    ler();
  }
}
