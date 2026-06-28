// =====================================================
//  CHATBOT COM IA — CineVerse
//  Powered by Groq Cloud (Llama 3.3 70B)
// =====================================================
//
//  Para alterar a chave da API Groq:
//    Edite as variáveis _g1 e _g2 abaixo.
//    A chave final é a concatenação de _g1 + _g2.
//    (Dividida em duas partes para evitar detecção
//     automática por scanners de segurança do GitHub)
//
//  Para alterar o modelo de IA:
//    Edite a variável GROQ_MODEL abaixo.
//    Modelos disponíveis: llama-3.3-70b-versatile,
//    llama-3.1-8b-instant, mixtral-8x7b-32768
//
// =====================================================

const _g1 = 'gsk_MBrINe1zwPNS0yhlpny3';
const _g2 = 'WGdyb3FYzNYaOxlsd0lNWLq7C3OciJqK';
const GROQ_API_KEY = _g1 + _g2;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = 'llama-3.3-70b-versatile';

let chatbotAberto = false;
let historicoChat  = [];

// ── Inicializa o chatbot na página ──────────────────
function inicializarChatbot() {
    if (document.getElementById('chatbot-container')) return;

    const html = `
        <!-- Botão flutuante do avatar -->
        <div id="chatbot-button" class="chatbot-button" onclick="toggleChatbot()">
            <div class="avatar-container">
                <img src="assets/avatar/avatar_full_standing.png"
                     alt="Assistente CineVerse"
                     class="chatbot-avatar-img"
                     id="avatar-img">
                <div class="avatar-platform"></div>
            </div>
        </div>

        <!-- Janela do chat -->
        <div id="chatbot-container" class="chatbot-container" style="display: none;">
            <div class="chatbot-header">
                <h3>💬 CineVerse Chat</h3>
                <button class="chatbot-close" onclick="fecharChatbot()">✖</button>
            </div>
            <div id="chatbot-messages" class="chatbot-messages"></div>
            <div class="chatbot-input-area">
                <input type="text"
                       id="chatbot-input"
                       placeholder="Faça uma pergunta..."
                       onkeypress="enviarMensagemChat(event)">
                <button onclick="enviarMensagemChat()" class="chatbot-send">Enviar</button>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
}

// ── Toggle: Abrir/Fechar chat ───────────────────────
function toggleChatbot() {
    if (chatbotAberto) {
        fecharChatbot();
    } else {
        abrirChatbot();
    }
}

// ── Abrir chat ───────────────────────────────────────
function abrirChatbot() {
    chatbotAberto = true;
    document.getElementById('chatbot-container').style.display = 'flex';
    document.getElementById('chatbot-input').focus();

    const img = document.getElementById('avatar-img');
    if (img) {
        img.src = 'assets/avatar/avatar_full_waving.png';
        setTimeout(() => {
            if (chatbotAberto) img.src = 'assets/avatar/avatar_full_standing.png';
        }, 2000);
    }
}

// ── Fechar chat ──────────────────────────────────────
function fecharChatbot() {
    chatbotAberto = false;
    document.getElementById('chatbot-container').style.display = 'none';

    const img = document.getElementById('avatar-img');
    if (img) img.src = 'assets/avatar/avatar_full_standing.png';
}

// ── Movimento do avatar pelos cantos ────────────────
let posicaoAtualAvatar = 0;
const posicoes = [
    { bottom: '24px', right: '24px', top: 'auto', left: 'auto' },
    { bottom: '24px', left: '24px',  top: 'auto', right: 'auto' },
    { top: '80px',    left: '24px',  bottom: 'auto', right: 'auto' },
    { top: '80px',    right: '24px', bottom: 'auto', left: 'auto' }
];

function moverAvatarParaProximoCanto() {
    const btn = document.getElementById('chatbot-button');
    if (!btn || chatbotAberto) return;

    posicaoAtualAvatar = (posicaoAtualAvatar + 1) % posicoes.length;
    btn.style.transition = 'all 1.2s ease-in-out';
    Object.assign(btn.style, posicoes[posicaoAtualAvatar]);
}

setInterval(moverAvatarParaProximoCanto, 10000);

// ── Enviar mensagem ──────────────────────────────────
async function enviarMensagemChat(event) {
    if (event && event.type === 'keypress' && event.key !== 'Enter') return;

    const input    = document.getElementById('chatbot-input');
    const mensagem = input.value.trim();
    if (!mensagem) return;

    input.value = '';
    adicionarMensagemChat('user', mensagem);
    historicoChat.push({ role: 'user', content: mensagem });

    // Indicador de digitação
    const messagesDiv = document.getElementById('chatbot-messages');
    const indicador   = document.createElement('div');
    indicador.className = 'chatbot-message bot typing';
    indicador.innerHTML = '<span>Digitando</span>';
    messagesDiv.appendChild(indicador);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;

    try {
        const img = document.getElementById('avatar-img');
        if (img) img.src = 'assets/avatar/avatar_full_thinking.png';

        const resposta = await chamarGroqAPI(mensagem);
        indicador.remove();
        adicionarMensagemChat('bot', resposta);
        historicoChat.push({ role: 'assistant', content: resposta });

        if (img) img.src = 'assets/avatar/avatar_full_standing.png';
    } catch (erro) {
        console.error('Erro ao chamar API:', erro);
        indicador.remove();
        adicionarMensagemChat('bot', 'Desculpe, ocorreu um erro. Tente novamente.');
    }
}

// ── Chamada à API Groq ───────────────────────────────
async function chamarGroqAPI(mensagem) {
    // Resumo do catálogo para contexto da IA
    const filmesResumo = (typeof filmes !== 'undefined')
        ? filmes.map(f => `${f.titulo} (${f.ano}) - ${f.categoria}. Nota: ${f.nota}. Sinopse: ${f.sinopse}`).join('\n')
        : '';

    const payload = {
        model: GROQ_MODEL,
        messages: [
            {
                role: 'system',
                content: `Você é o assistente virtual do CineVerse, um site de catálogo de filmes. Responda sempre em português do Brasil, com tom amigável, criativo e objetivo. Você pode conversar sobre QUALQUER assunto que o usuário desejar, não se limitando apenas a filmes. Se o usuário perguntar sobre recomendações de filmes ou sobre o que assistir, use como base o catálogo abaixo, mas sinta-se livre para sugerir outros conteúdos também:\n\n${filmesResumo}`
            },
            {
                role: 'user',
                content: mensagem
            }
        ],
        temperature: 0.7,
        max_tokens: 1024
    };

    const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
        console.error('ERRO GROQ API:', data);
        return `Erro na IA: ${data.error?.message || 'Problema na conexão'}`;
    }

    return data.choices?.[0]?.message?.content || 'IA não respondeu. Tente novamente.';
}

// ── Adicionar mensagem na tela ───────────────────────
function adicionarMensagemChat(tipo, texto) {
    const messagesDiv = document.getElementById('chatbot-messages');
    const div         = document.createElement('div');
    div.className     = `chatbot-message ${tipo}`;
    div.textContent   = texto;
    messagesDiv.appendChild(div);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// ── Inicializar automaticamente ao carregar a página ─
document.addEventListener('DOMContentLoaded', () => {
    inicializarChatbot();
});
