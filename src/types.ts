export interface Prompt {
  id: string;
  title: string;
  system_instruction: string;
  user_prompt: string;
  variables: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Execution {
  id: string;
  prompt_id: string;
  input_variables: Record<string, string>;
  output: string;
  model: string;
  created_at: string;
}

export type ModelType = 'gemini-3-flash-preview' | 'gemini-3.1-pro-preview' | 'gemini-2.5-flash-image';
