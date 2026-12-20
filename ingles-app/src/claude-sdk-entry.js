// Empaqueta el SDK oficial de Anthropic para usarlo en la WebView sin bundler.
// Se genera con: npm run build:sdk  ->  www/vendor/claude-sdk.js (window.ClaudeSDK)
import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";

window.ClaudeSDK = { Anthropic, betaJSONSchemaOutputFormat };
