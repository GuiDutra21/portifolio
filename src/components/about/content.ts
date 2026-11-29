// Textos da seção "Sobre mim". Edite à vontade: o layout se ajusta.

import { ABOUT_CONFIG } from "./config";

export const ABOUT = {
  index: "01",
  label: "Sobre mim",

  photo: ABOUT_CONFIG.photo, // qual foto: em src/components/about/config.ts
  photoAlt: "Foto de Guilherme Silva Dutra",

  // Frase de abertura (não precisa repetir o nome: ele já está no hero)
  title: "Da engenharia de software à inteligência artificial",

  paragraphs: [
    "Sou residente em Inteligência Artificial no Eldorado e graduando em Engenharia de Software na UnB.",
    "Na residência, desenvolvi um agente com RAG e text-to-SQL sobre agronegócio e legislação ambiental que chegou a 98% de acerto em valores numéricos, avaliado com LLM-as-judge. Também participei do Checa AI, um assistente de checagem de fatos que usa um BERTimbau com fine-tuning para detectar desinformação em português.",
    "No TCC, comparo CNNs e Vision Transformers na classificação de lesões de pele, usando técnicas de explicabilidade como Grad-CAM para entender em que cada modelo se apoia.",
    "Antes da IA, trabalhei como fullstack (React, TypeScript e FastAPI) em duas aplicações da ANTT usadas em todo o Brasil, com deploy no Kubernetes, e também já desenvolvi um app Flutter de empréstimos para uma instituição financeira.",
    "Hoje busco oportunidades como Engenheiro de IA, com foco em agentes, RAG e LLMs em produção.",
  ],
};
