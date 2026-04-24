export type ChatRole = 'system' | 'user' | 'assistant';

export type LlamaChatContent =
  | string
  | Array<
      | {
          type: 'text';
          text: string;
        }
      | {
          type: 'image_url';
          image_url: {
            url: string;
          };
        }
    >;

export interface LlamaChatMessage {
  role: ChatRole;
  content: LlamaChatContent;
}

export interface LlamaChatCompletionResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      role?: string;
      content?: string | null;
      reasoning_content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}
