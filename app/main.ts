import { file, spawn } from "bun";
import OpenAI from "openai";

async function main() {
  const [, , flag, prompt] = process.argv;

  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
  const model = process.env.OPENROUTER_MODEL ?? "anthropic/claude-haiku-4.5";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const response = await client.chat.completions.create({
    model: model,
    messages: [{ role: "user", content: prompt }],
    tools: [
      {
        type: "function",
        function: {
          name: "Read",
          description: "Read and return the contents of a file",
          parameters: {
            type: "object",
            properties: {
              file_path: {
                type: "string",
                description: "The path to the file to read",
              },
            },
            required: ["file_path"],
          },
        },
      },
    ],
  });

  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  const llmResponse = response.choices[0];
  const toolCalls = llmResponse.message.tool_calls;
  if (!toolCalls || toolCalls.length === 0) {
    console.log(response.choices[0].message.content);
    return;
  }
  const readToolCall = toolCalls?.find(
    (tc) => tc.type === "function" && tc.function.name === "Read",
  ) as OpenAI.ChatCompletionMessageFunctionToolCall;

  if (readToolCall) {
    try {
      const toolParameters = JSON.parse(readToolCall.function.arguments);
      const fileToRead = file(toolParameters.file_path);
      const fileContent = await fileToRead.text();
      console.log(fileContent);
    } catch (e) {
      throw new Error("Failed to parse read tool parameters", {
        cause: e,
      });
    }
  }
}

main();
