export const CLIENT_CATEGORIES = ["Claude","ChatGPT / OpenAI","Codex","Gemini / Google","Antigravity","Cursor","Windsurf","GitHub Copilot","Cline","OpenCode","Qwen","Grok","DeepSeek","Kiro","Trae","Roo Code","Kilo Code","MCP Inspector","Continue","VS Code","JetBrains","Zed","Cherry Studio","LM Studio","Perplexity","Unknown"] as const;
const rules: Array<[RegExp,typeof CLIENT_CATEGORIES[number]]> = [
 [/antigravity|antigrafity/,"Antigravity"],[/\bcodex\b|codex[_-]/,"Codex"],[/github[\s_-]*copilot|\bcopilot\b/,"GitHub Copilot"],[/\broo[\s_-]*code\b/,"Roo Code"],[/\bkilo[\s_-]*code\b/,"Kilo Code"],[/\bcline\b/,"Cline"],[/\bcursor\b/,"Cursor"],[/\bwindsurf\b/,"Windsurf"],[/\bopencode\b|open[\s_-]code/,"OpenCode"],[/\bkiro\b/,"Kiro"],[/\btrae\b/,"Trae"],[/\bclaude\b|anthropic/,"Claude"],[/\bgemini\b/,"Gemini / Google"],[/chatgpt|openai/,"ChatGPT / OpenAI"],[/\bqwen\b/,"Qwen"],[/\bgrok\b/,"Grok"],[/\bdeepseek\b/,"DeepSeek"],[/mcp[\s_-]*inspector/,"MCP Inspector"],[/\bcontinue(?:\.dev|[-_ ]mcp)?\b/,"Continue"],[/visual studio code|\bvscode\b|\bvs code\b/,"VS Code"],[/jetbrains/,"JetBrains"],[/\bzed\b/,"Zed"],[/cherry[\s_-]*studio/,"Cherry Studio"],[/lm[\s_-]*studio/,"LM Studio"],[/perplexity/,"Perplexity"]
];
export function detectClient(name:unknown,agent:unknown):typeof CLIENT_CATEGORIES[number] {
 const match=(value:unknown)=>typeof value==="string"?rules.find(([r])=>r.test(value.toLowerCase().slice(0,512)))?.[1]:undefined;
 return match(name)??match(agent)??"Unknown";
}
