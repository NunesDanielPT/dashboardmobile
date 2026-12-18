// Relógio da sala: hora, temperatura e humidade em dois ecrãs + servidor para o dashboard
//   - LCD 128x32
//   - display de 4 dígitos (chip TM1650)
//   - sensor DHT11
//   - http://192.168.0.80/dados  ->  {"temperatura":21.0,"humidade":55.0}  (lido pelo dashboardmobile)
//
// Placa no Arduino IDE: "ESP32 Dev Module"
// Bibliotecas: DHT sensor library (Adafruit) + Adafruit Unified Sensor
// Ficheiros na mesma pasta: lcd128_32_io.h (e o .cpp que veio com ele, se tiver)

#include <WiFi.h>
#include <WebServer.h>
#include <time.h>
#include <DHT.h>
#include "lcd128_32_io.h"

// ---------- Wi-Fi (preenche com os teus dados) ----------
const char* WIFI_NOME = "NOME_DA_REDE";
const char* WIFI_PASS = "PASSWORD_DA_REDE";

// ---------- IP fixo ----------
// O ESP32 liga-se primeiro por DHCP, copia o router/máscara/DNS da tua rede
// e depois fica sempre com este IP. Assim o dashboard encontra-o sempre no mesmo sítio.
// Põe false para deixar o router escolher o IP.
const bool USAR_IP_FIXO = true;
const IPAddress IP_FIXO(192, 168, 0, 80);

// ---------- Ligações (pino a contar do USB, lado direito) ----------
const int PINO_DHT = 27;  // pino 9
const int PINO_SDA = 26;  // pino 10, LCD
const int PINO_SCL = 25;  // pino 11, LCD
const int PINO_CLK = 33;  // pino 12, 4 dígitos
const int PINO_DIO = 32;  // pino 13, 4 dígitos

const unsigned long TEMPO_ECRA = 3000;     // cada ecrã fica 3 segundos
const unsigned long TEMPO_LEITURA = 5000;  // lê o sensor de 5 em 5 segundos (o DHT11 não gosta de menos de 2 s)
const int BRILHO = 3;                      // 1 (fraco) a 8 (máximo)

DHT dht(PINO_DHT, DHT11);
lcd ecra(PINO_SDA, PINO_SCL);
WebServer web(80);

float temperatura = NAN;
float humidade = NAN;
unsigned long ultimaLeitura = 0;
unsigned long ultimaLeituraOk = 0;

// ---------- Display de 4 dígitos (TM1650) ----------
const uint8_t NUMEROS[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66,
                             0x6D, 0x7D, 0x07, 0x7F, 0x6F};
const uint8_t VAZIO = 0x00;
const uint8_t MENOS = 0x40;
const uint8_t GRAU = 0x63;
const uint8_t LETRA_C = 0x39;
const uint8_t LETRA_H = 0x76;
const uint8_t LETRA_E = 0x79;
const uint8_t LETRA_R = 0x50;
const uint8_t PONTO = 0x80;

void tmByte(uint8_t valor) {
  for (int i = 7; i >= 0; i--) {
    digitalWrite(PINO_DIO, (valor >> i) & 1);
    delayMicroseconds(5);
    digitalWrite(PINO_CLK, HIGH);
    delayMicroseconds(5);
    digitalWrite(PINO_CLK, LOW);
    delayMicroseconds(5);
  }
  // Larga a linha para o chip confirmar a receção
  pinMode(PINO_DIO, INPUT_PULLUP);
  delayMicroseconds(5);
  digitalWrite(PINO_CLK, HIGH);
  delayMicroseconds(5);
  digitalWrite(PINO_CLK, LOW);
  delayMicroseconds(5);
  digitalWrite(PINO_DIO, LOW);
  pinMode(PINO_DIO, OUTPUT);
}

void tmEnviar(uint8_t endereco, uint8_t dados) {
  digitalWrite(PINO_DIO, HIGH);
  digitalWrite(PINO_CLK, HIGH);
  delayMicroseconds(5);
  digitalWrite(PINO_DIO, LOW);
  delayMicroseconds(5);
  digitalWrite(PINO_CLK, LOW);
  delayMicroseconds(5);

  tmByte(endereco);
  tmByte(dados);

  digitalWrite(PINO_DIO, LOW);
  delayMicroseconds(5);
  digitalWrite(PINO_CLK, HIGH);
  delayMicroseconds(5);
  digitalWrite(PINO_DIO, HIGH);
  delayMicroseconds(5);
}

void digitos(uint8_t a, uint8_t b, uint8_t c, uint8_t d) {
  tmEnviar(0x48, ((BRILHO & 7) << 4) | 0x01);  // liga e define o brilho
  tmEnviar(0x68, a);
  tmEnviar(0x6A, b);
  tmEnviar(0x6C, c);
  tmEnviar(0x6E, d);
}

// ---------- LCD ----------
void mostrarLcd(const char* titulo, const char* valor) {
  char linha1[19];
  char linha2[19];
  snprintf(linha1, sizeof(linha1), "%s", titulo);
  snprintf(linha2, sizeof(linha2), "%s", valor);

  ecra.Clear();
  ecra.Cursor(1, 3);
  ecra.Display(linha1);
  ecra.Cursor(2, 3);
  ecra.Display(linha2);

  Serial.print(titulo);
  Serial.print(": ");
  Serial.println(valor);
}

// ---------- Ecrãs (cada um é desenhado uma vez e fica TEMPO_ECRA) ----------
bool mostrarHora() {
  struct tm agora;
  if (!getLocalTime(&agora, 10)) return false;  // ainda sem hora: salta este ecrã
  char valor[19];
  snprintf(valor, sizeof(valor), "%02d:%02d", agora.tm_hour, agora.tm_min);
  mostrarLcd("Hora", valor);
  digitos(NUMEROS[agora.tm_hour / 10], NUMEROS[agora.tm_hour % 10] | PONTO,
          NUMEROS[agora.tm_min / 10], NUMEROS[agora.tm_min % 10]);
  return true;
}

bool mostrarTemperatura() {
  if (isnan(temperatura)) return false;
  char valor[19];
  snprintf(valor, sizeof(valor), "%.1f C", temperatura);
  mostrarLcd("Temperatura", valor);
  int t = constrain((int)lround(temperatura), -9, 99);
  int n = abs(t);
  uint8_t primeiro = t < 0 ? MENOS : (n >= 10 ? NUMEROS[n / 10] : VAZIO);
  digitos(primeiro, NUMEROS[n % 10], GRAU, LETRA_C);
  return true;
}

bool mostrarHumidade() {
  if (isnan(humidade)) return false;
  char valor[19];
  snprintf(valor, sizeof(valor), "%.0f %%", humidade);
  mostrarLcd("Humidade", valor);
  int h = constrain((int)lround(humidade), 0, 99);
  digitos(h >= 10 ? NUMEROS[h / 10] : VAZIO, NUMEROS[h % 10], VAZIO, LETRA_H);
  return true;
}

void mostrarErro() {
  mostrarLcd("Erro sensor", "Ver fios");
  digitos(LETRA_E, LETRA_R, LETRA_R, VAZIO);
}

// ---------- Sensor ----------
void lerSensor() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    Serial.println("Leitura inválida do DHT11");
    return;
  }
  temperatura = t;
  humidade = h;
  ultimaLeituraOk = millis();
}

// ---------- Servidor web para o dashboard ----------
void responderDados() {
  web.sendHeader("Access-Control-Allow-Origin", "*");
  web.sendHeader("Cache-Control", "no-store");
  if (isnan(temperatura) || millis() - ultimaLeituraOk > 60000) {
    web.send(503, "application/json", "{\"erro\":\"sem leitura do sensor\"}");
    return;
  }
  char json[160];
  snprintf(json, sizeof(json),
           "{\"temperatura\":%.1f,\"humidade\":%.1f,\"wifi_dbm\":%d,\"ligado_ha_s\":%lu}",
           temperatura, humidade, WiFi.RSSI(), millis() / 1000);
  web.send(200, "application/json", json);
}

void responderInicio() {
  char html[400];
  snprintf(html, sizeof(html),
           "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>"
           "<title>Relógio da sala</title><h1>Relógio da sala</h1>"
           "<p>Temperatura: <b>%.1f °C</b><br>Humidade: <b>%.0f %%</b><br>Wi-Fi: %d dBm</p>"
           "<p><a href='/dados'>/dados</a> (JSON para o dashboard)</p>",
           temperatura, humidade, WiFi.RSSI());
  web.send(200, "text/html; charset=utf-8", html);
}

// ---------- Wi-Fi ----------
void ligarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_NOME, WIFI_PASS);
  mostrarLcd("Wi-Fi", "a ligar...");

  unsigned long inicio = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 20000) delay(250);
  if (WiFi.status() != WL_CONNECTED) {
    mostrarLcd("Wi-Fi", "sem ligacao");
    return;  // continua a funcionar como relógio/termómetro e tenta de novo mais tarde
  }

  if (USAR_IP_FIXO && !(WiFi.localIP() == IP_FIXO)) {
    // Usa o router, a máscara e o DNS que o DHCP deu, mas com o IP fixo
    IPAddress router = WiFi.gatewayIP(), mascara = WiFi.subnetMask(), dns = WiFi.dnsIP();
    WiFi.disconnect();
    delay(200);
    WiFi.config(IP_FIXO, router, mascara, dns);
    WiFi.begin(WIFI_NOME, WIFI_PASS);
    inicio = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - inicio < 20000) delay(250);
  }

  char ip[19];
  snprintf(ip, sizeof(ip), "%s", WiFi.localIP().toString().c_str());
  mostrarLcd("IP", ip);
  delay(1500);
}

void setup() {
  Serial.begin(115200);

  digitalWrite(PINO_CLK, HIGH);
  digitalWrite(PINO_DIO, HIGH);
  pinMode(PINO_CLK, OUTPUT);
  pinMode(PINO_DIO, OUTPUT);
  digitalWrite(PINO_CLK, HIGH);
  digitalWrite(PINO_DIO, HIGH);

  dht.begin();
  ecra.Init();
  ecra.Clear();
  mostrarLcd("A iniciar", "...");
  digitos(0x7F | PONTO, 0x7F | PONTO, 0x7F | PONTO, 0x7F | PONTO);  // teste: 8.8.8.8.

  ligarWifi();
  configTzTime("WET0WEST,M3.5.0/1,M10.5.0", "pt.pool.ntp.org", "pool.ntp.org");

  web.on("/", responderInicio);
  web.on("/dados", responderDados);
  web.begin();

  delay(2000);  // o DHT11 precisa de tempo para arrancar
  lerSensor();
}

// O ciclo nunca fica parado: atende o dashboard, lê o sensor e troca de ecrã quando é altura
int ecraAtual = -1;
unsigned long mudouEcra = 0;
unsigned long ultimaVerificacaoWifi = 0;

void loop() {
  web.handleClient();
  unsigned long agora = millis();

  if (agora - ultimaLeitura >= TEMPO_LEITURA) {
    ultimaLeitura = agora;
    lerSensor();
  }

  // Se o Wi-Fi caiu, tenta voltar a ligar de 30 em 30 segundos
  if (WiFi.status() != WL_CONNECTED && agora - ultimaVerificacaoWifi > 30000) {
    ultimaVerificacaoWifi = agora;
    WiFi.reconnect();
  }

  if (ecraAtual == -1 || agora - mudouEcra >= TEMPO_ECRA) {
    mudouEcra = agora;
    // Passa ao ecrã seguinte; salta os que ainda não têm dados
    for (int tentativas = 0; tentativas < 3; tentativas++) {
      ecraAtual = (ecraAtual + 1) % 3;
      bool mostrou = ecraAtual == 0 ? mostrarHora() : ecraAtual == 1 ? mostrarTemperatura() : mostrarHumidade();
      if (mostrou) return;
    }
    mostrarErro();
  }
}
