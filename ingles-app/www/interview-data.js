// Banco de preguntas de entrevista para call center (BPO).
// stage: screening (reclutador) · ops (supervisor de operaciones) · close (cierre)
// why: por qué la preguntan · tip: cómo responder · model: respuesta modelo · keys: frases clave
window.INTERVIEW = {
  greeting: "Hi, thanks for coming in today. My name is Mia, and I'm a recruiter here. This interview will be in English, so just relax and answer naturally. Let's get started.",
  closing: "Thank you so much for your time today. That's the end of the interview. We'll review your answers and get back to you soon. Have a great day!",

  questions: [
    {
      id: "about", stage: "screening",
      q: "Tell me a little bit about yourself.",
      es: "Háblame un poco de ti.",
      why: "Es la primera impresión. Miden fluidez, seguridad y si conectas tu historia con el puesto.",
      tip: "Sigue el orden presente → pasado → futuro. 45–60 segundos. Termina hablando del puesto, no de tu vida privada.",
      model: "Sure. My name is Carlos, I'm 25 years old and I'm from Santo Domingo. Right now I work in sales at a retail store, where I help customers every day and solve their problems. Before that, I finished high school and took English classes for two years. I'm a patient, positive person and I love talking with people, so I'm excited about the opportunity to grow in customer service here.",
      keys: ["Right now I work as...", "Before that, I...", "I'm excited about the opportunity to..."]
    },
    {
      id: "why_cc", stage: "screening",
      q: "Why do you want to work in a call center?",
      es: "¿Por qué quieres trabajar en un call center?",
      why: "Quieren saber si vas a durar. La rotación en call centers es alta.",
      tip: "No digas solo \"por el dinero\" ni \"para practicar inglés\". Habla de crecimiento, de ayudar a la gente y de usar tu inglés para trabajar.",
      model: "I want to work in a call center because I enjoy helping people and I'm good at staying calm. It's also a great place to use my English every day and keep improving. I know there are opportunities to grow, like becoming a team leader or a trainer, and I want to build a long-term career here.",
      keys: ["I enjoy helping people", "build a long-term career", "opportunities to grow"]
    },
    {
      id: "experience", stage: "screening",
      q: "Do you have any customer service experience?",
      es: "¿Tienes experiencia en servicio al cliente?",
      why: "Buscan señales de que sabes tratar con clientes, aunque no hayas trabajado en un call center.",
      tip: "Si no tienes experiencia formal, usa cualquier trabajo con gente: colmado, tienda, negocio familiar, iglesia, ventas por Instagram.",
      model: "Yes, I do. For the past year I've been helping at my family's store, where I attend customers, answer their questions and handle complaints. I learned to listen first, stay polite even when people are upset, and find a quick solution. I haven't worked in a call center yet, but I'm a fast learner.",
      keys: ["For the past year I've been...", "handle complaints", "I'm a fast learner"]
    },
    {
      id: "shifts", stage: "screening",
      q: "Are you available to work rotating shifts, including nights, weekends and holidays?",
      es: "¿Tienes disponibilidad para turnos rotativos, incluyendo noches, fines de semana y feriados?",
      why: "Es eliminatoria. Muchas cuentas atienden clientes de Estados Unidos en su horario.",
      tip: "Responde claro y con seguridad. Si tienes alguna limitación, dila con honestidad y ofrece una alternativa.",
      model: "Yes, I'm fully available. I understand that the accounts follow the customers' schedule, so I'm flexible with rotating shifts, nights, weekends and holidays. I also live close by, so transportation won't be a problem.",
      keys: ["I'm fully available", "I'm flexible with...", "won't be a problem"]
    },
    {
      id: "angry", stage: "ops",
      q: "How would you handle an angry customer?",
      es: "¿Cómo manejarías a un cliente molesto?",
      why: "Es la pregunta más importante del puesto. Miden empatía, control y si conoces un método.",
      tip: "Usa un método con pasos: escuchar, mostrar empatía, disculparte, resolver y confirmar. Da un ejemplo de frase que dirías.",
      model: "First, I would let the customer explain the problem without interrupting, because sometimes they just need to be heard. Then I would show empathy, for example: \"I completely understand how frustrating this must be.\" After that, I would apologize for the inconvenience, find the best solution, and confirm that the customer is satisfied before ending the call. I never take it personally.",
      keys: ["I completely understand how frustrating this must be", "I apologize for the inconvenience", "I never take it personally"]
    },
    {
      id: "pressure", stage: "ops",
      q: "Tell me about a time you worked under pressure.",
      es: "Cuéntame de una vez que trabajaste bajo presión.",
      why: "En un call center hay llamadas seguidas, metas de tiempo y clientes difíciles.",
      tip: "Usa el método STAR: Situación, Tarea, Acción, Resultado. Cuenta algo real y cierra con un resultado concreto.",
      model: "Last December, our store was full every day and two coworkers were sick. My task was to handle the register and also answer customer questions. I stayed organized, prioritized the customers who were waiting the longest, and asked my manager for help when I needed it. As a result, we had our best sales week of the year and no complaints.",
      keys: ["My task was to...", "I prioritized...", "As a result,..."]
    },
    {
      id: "dont_know", stage: "ops",
      q: "What would you do if you didn't know the answer to a customer's question?",
      es: "¿Qué harías si no sabes la respuesta a la pregunta de un cliente?",
      why: "Prueban honestidad y si sabes usar recursos (base de conocimiento, supervisor).",
      tip: "Nunca inventes una respuesta. Explica que lo buscarías y cómo mantendrías informado al cliente.",
      model: "I would never guess. I would tell the customer, \"That's a great question. Let me check that for you. May I place you on a brief hold?\" Then I would look in the knowledge base or ask my supervisor. When I come back, I would thank the customer for holding and give the correct information.",
      keys: ["Let me check that for you", "May I place you on a brief hold?", "Thank you for holding"]
    },
    {
      id: "good_service", stage: "ops",
      q: "What does good customer service mean to you?",
      es: "¿Qué significa para ti un buen servicio al cliente?",
      why: "Quieren ver si entiendes que el objetivo es resolver en la primera llamada y dejar al cliente satisfecho.",
      tip: "Menciona: escuchar, ser amable, resolver en la primera llamada y hacer que el cliente se sienta valorado.",
      model: "To me, good customer service means listening carefully, being friendly and solving the problem on the first call. The customer should hang up feeling that someone really cared about them. Even if I can't give them exactly what they want, I can always give them a clear answer and a good experience.",
      keys: ["solving the problem on the first call", "someone really cared about them", "a clear answer"]
    },
    {
      id: "strength", stage: "ops",
      q: "What is your greatest strength and what is one weakness?",
      es: "¿Cuál es tu mayor fortaleza y cuál es una debilidad?",
      why: "Miden autoconocimiento. La debilidad debe ser real pero que ya estés mejorando.",
      tip: "Fortaleza con ejemplo. Debilidad real + lo que haces para mejorarla. Evita \"soy perfeccionista\".",
      model: "My greatest strength is my patience. Even when a customer is rude, I stay calm and polite. One weakness is that my English is still improving, especially when people speak very fast. To fix that, I practice every day with an app and I watch series in English without subtitles.",
      keys: ["My greatest strength is...", "One weakness is that...", "To fix that, I..."]
    },
    {
      id: "five_years", stage: "ops",
      q: "Where do you see yourself in five years?",
      es: "¿Dónde te ves en cinco años?",
      why: "Quieren saber si te vas a quedar y si tienes ambición dentro de la empresa.",
      tip: "Conecta tu futuro con la empresa: team leader, trainer, quality analyst.",
      model: "In five years, I see myself growing inside the company. I'd like to start as an excellent agent, learn everything about the account, and then become a team leader or a quality analyst, helping new agents succeed.",
      keys: ["I see myself growing inside the company", "I'd like to...", "helping new agents succeed"]
    },
    {
      id: "hire", stage: "close",
      q: "Why should we hire you?",
      es: "¿Por qué deberíamos contratarte?",
      why: "Es tu momento de venderte. Resume tus mejores puntos.",
      tip: "Tres razones concretas: experiencia con clientes, actitud y disponibilidad. Cierra con entusiasmo.",
      model: "You should hire me because I have experience helping customers, I'm patient under pressure, and I'm fully available for any shift. I'm also committed to improving my English every day. I'm reliable, I learn fast, and I really want to be part of this team.",
      keys: ["You should hire me because...", "I'm reliable", "I really want to be part of this team"]
    },
    {
      id: "questions", stage: "close",
      q: "Do you have any questions for us?",
      es: "¿Tienes alguna pregunta para nosotros?",
      why: "Decir \"no\" da poco interés. Una buena pregunta te hace ver profesional.",
      tip: "Pregunta por el entrenamiento, la cuenta o cómo medir el éxito. No preguntes por el salario en la primera entrevista si no lo mencionan.",
      model: "Yes, thank you. How long is the training, and what does success look like for a new agent in the first three months?",
      keys: ["How long is the training?", "What does success look like...?"]
    }
  ],

  // Llamada de prueba (mock call): el candidato es el agente, Mia es el cliente.
  calls: [
    {
      id: "billing",
      title: "Cobro doble",
      setup: "You are Linda Moore, a customer calling a phone company. You were charged twice this month ($49.99 two times). You are annoyed but polite. Your account number is 4471. You want a refund.",
      opening: "Hi, yeah, I'm calling because I just checked my bank account and you guys charged me twice this month. I need this fixed."
    },
    {
      id: "internet",
      title: "Internet caído",
      setup: "You are Mike Johnson, a customer of an internet provider. Your internet has been down since this morning and you work from home. You are frustrated and a bit impatient. Your router lights are blinking orange.",
      opening: "Hello? My internet has been down since this morning and I work from home. This is the second time this month. What's going on?"
    },
    {
      id: "cancel",
      title: "Cancelar servicio",
      setup: "You are Sarah Lee, a customer who wants to cancel a streaming subscription because it is too expensive ($19.99 per month). You are calm but firm. You might stay if offered a real discount.",
      opening: "Hi, I'd like to cancel my subscription, please. It's just too expensive for me right now."
    }
  ],

  // Frases que un agente usa todos los días
  agentPhrases: [
    { en: "Thank you for calling. My name is Carlos. How may I help you today?", es: "Gracias por llamar. Mi nombre es Carlos. ¿En qué le puedo ayudar hoy?" },
    { en: "May I have your full name and account number, please?", es: "¿Me da su nombre completo y número de cuenta, por favor?" },
    { en: "I completely understand how frustrating this must be.", es: "Entiendo completamente lo frustrante que debe ser." },
    { en: "I apologize for the inconvenience.", es: "Le pido disculpas por el inconveniente." },
    { en: "May I place you on a brief hold while I check that?", es: "¿Le puedo poner en espera un momento mientras lo verifico?" },
    { en: "Thank you for holding.", es: "Gracias por esperar." },
    { en: "Let me transfer you to the right department.", es: "Permítame transferirle al departamento correcto." },
    { en: "Is there anything else I can help you with?", es: "¿Hay algo más en lo que le pueda ayudar?" },
    { en: "Thank you for your patience. Have a great day!", es: "Gracias por su paciencia. ¡Que tenga un excelente día!" }
  ]
};
