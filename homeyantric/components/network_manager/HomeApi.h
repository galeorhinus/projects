#pragma once
// What every HomeYantric device answers, whatever it controls: who may call it, the household PIN
// and passes, the clock, setup and erase.
#include <string>
#include "cJSON.h"
#include "esp_http_server.h"

namespace homeapi {

// Adds the headers that let another HomeYantric page, or an app with a pass, read the answer.
void addCors(httpd_req_t *req);

// Registers a handler that refuses commands sent by unrelated websites.
esp_err_t registerGuarded(httpd_handle_t server, const httpd_uri_t *uri);

// True when the request carries the household PIN or a pass, or no PIN has been chosen yet.
// Otherwise it has already answered the request.
bool allowed(httpd_req_t *req);

// Everything in this file's own list of addresses.
void registerHandlers(httpd_handle_t server);

esp_err_t sendJson(httpd_req_t *req, cJSON *root);  // frees root
esp_err_t sendError(httpd_req_t *req, const char *status, const char *error);

// Answers 400 and returns null when the body is not a JSON object. The caller deletes the result.
cJSON *readJson(httpd_req_t *req, size_t limit);

std::string chipId();  // the Wi-Fi MAC as 12 hex digits; never changes

// Starts sharing the household with the other devices on the network.
void startSharing();

}  // namespace homeapi
