

// ── CONFIGURAÇÃO DE ADMIN ────────────────────────────
const ADMIN_EMAIL = 'nunesbenignoleandro@gmail.com'; // Altere para seu e-mail de admin

const firebaseConfig = {
  apiKey: "AIzaSyDXDCtldC2hWY9JeMeyJvp-mLFUHPlgoao",
  authDomain: "cineverse-forum.firebaseapp.com",
  databaseURL: "https://cineverse-forum-default-rtdb.firebaseio.com",
  projectId: "cineverse-forum",
  storageBucket: "cineverse-forum.firebasestorage.app",
  messagingSenderId: "10437561224",
  appId: "1:10437561224:web:a4932b2c0758841af7c83d",
  measurementId: "G-ZBWZCVH0JF"
};

// Inicializar Firebase (Compat Mode)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

let usuarioLogado = null;
let favoritos = [];
let assistirDepoisLista = [];
let comentariosRef = null;
let filmeAtualId = null;

// ── Observador de Autenticação ───────────────────────
auth.onAuthStateChanged((user) => {
    if (user) {
        usuarioLogado = {
            uid: user.uid,
            email: user.email,
            nome: user.displayName || user.email.split('@')[0]
        };
        carregarDadosUsuario();
    } else {
        usuarioLogado = null;
        favoritos = [];
        assistirDepoisLista = [];
    }
    atualizarInterface();
    carregarFilmesIniciais();
});

function atualizarInterface() {
    const areaPesquisa = document.getElementById('area-pesquisa');
    const areaCategorias = document.getElementById('area-categorias');
    const userDropdown = document.getElementById('user-dropdown');
    const btnMinhaConta = document.getElementById('btn-minha-conta');

    if (usuarioLogado) {
        if (areaPesquisa) areaPesquisa.style.display = 'flex';
        if (areaCategorias) areaCategorias.style.display = 'flex';
        const indicadorAdmin = usuarioLogado.email === ADMIN_EMAIL ? ' 👑' : '';
        btnMinhaConta.innerHTML = `👤 Olá, ${usuarioLogado.nome}${indicadorAdmin}`;
        userDropdown.innerHTML = `<a href="#" onclick="logout()">Sair da Conta</a>`;
    } else {
        if (areaPesquisa) areaPesquisa.style.display = 'none';
        if (areaCategorias) areaCategorias.style.display = 'none';
        btnMinhaConta.innerHTML = `👤 Minha Conta`;
        userDropdown.innerHTML = `<a href="#" onclick="abrirModalLogin()">Entrar / Cadastrar</a>`;
    }
}

// ── Carregamento de Filmes (Paywall) ────────────────
function carregarFilmesIniciais() {
    const listaParaExibir = usuarioLogado 
        ? filmes 
        : filmes.filter(f => ['Interestelar', 'Avatar', 'Batman', 'Matrix'].includes(f.titulo));
    
    renderizarFilmes(listaParaExibir);
}

function renderizarFilmes(lista) {
    const container = document.getElementById('containerFilmes');
    const naoEncontrado = document.getElementById('naoEncontrado');
    container.innerHTML = '';
    
    if (lista.length === 0) {
        naoEncontrado.style.display = 'flex';
        return;
    }
    
    naoEncontrado.style.display = 'none';
    lista.forEach(filme => {
        const card = document.createElement('div');
        card.className = 'card-filme';
        card.onclick = () => abrirFilme(filme.titulo, filme.id);
        card.innerHTML = `
            <div class="poster-box">
                <img src="${filme.imagem}" alt="${filme.titulo}">
                <div class="overlay-card"></div>
            </div>
            <div class="conteudo">
                <h3>${filme.categoria}</h3>
                <h2>${filme.titulo}</h2>
                <div class="nota">⭐ ${filme.nota}</div>
            </div>
        `;
        container.appendChild(card);
    });

    if (!usuarioLogado) {
        const banner = document.createElement('div');
        banner.className = 'paywall-banner';
        banner.innerHTML = `
            <div class="paywall-content">
                <h2>Crie sua conta para ver tudo!</h2>
                <p>O CineVerse tem mais de 40 filmes, favoritos e comentários. Cadastre-se grátis.</p>
                <button onclick="abrirModalLogin()">Cadastrar com E-mail</button>
            </div>
        `;
        container.appendChild(banner);
    }
}

// ── Auth Actions ─────────────────────────────────────
function realizarLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-pass').value;
    auth.signInWithEmailAndPassword(email, pass)
        .then(() => fecharModalLogin())
        .catch(err => alert("Erro ao entrar: " + err.message));
}

function realizarCadastro(e) {
    e.preventDefault();
    const nome = document.getElementById('cad-nome').value;
    const email = document.getElementById('cad-email').value;
    const pass = document.getElementById('cad-pass').value;

    auth.createUserWithEmailAndPassword(email, pass)
        .then((result) => {
            return result.user.updateProfile({ displayName: nome });
        })
        .then(() => fecharModalLogin())
        .catch(err => alert("Erro ao cadastrar: " + err.message));
}

function logout() {
    auth.signOut();
}

// ── Persistência Firebase ────────────────────────────
function carregarDadosUsuario() {
    if (!usuarioLogado) return;
    const ref = db.ref('usuarios/' + usuarioLogado.uid);
    ref.on('value', (snapshot) => {
        const dados = snapshot.val();
        if (dados) {
            favoritos = dados.favoritos || [];
            assistirDepoisLista = dados.assistirDepois || [];
        }
    });
}

function salvarDadosUsuario() {
    if (!usuarioLogado) return;
    db.ref('usuarios/' + usuarioLogado.uid).set({
        nome: usuarioLogado.nome,
        favoritos: favoritos,
        assistirDepois: assistirDepoisLista
    });
}

// ── Comentários (Firebase Realtime) ──────────────────
function renderizarComentarios(filmeTitulo, filmeId) {
    const container = document.getElementById('comentarios-lista');
    const inputArea = document.getElementById('comentario-input-area');
    const path = 'comentarios/filme_' + filmeId;
    
    filmeAtualId = filmeId;

    // Remover listener anterior se existir
    if (comentariosRef) {
        comentariosRef.off('value');
    }

    if (!usuarioLogado) {
        inputArea.innerHTML = `<p class="msg-login-comentar">Faça <a href="#" onclick="abrirModalLogin()">login</a> para comentar.</p>`;
    } else {
        inputArea.innerHTML = `
            <textarea id="novo-comentario" placeholder="Escreva seu comentário como ${usuarioLogado.nome}..." maxlength="500"></textarea>
            <button type="button" onclick="postarComentario('${filmeTitulo}', ${filmeId})">✓ Postar Comentário</button>
        `;
        // Adicionar suporte a Enter+Ctrl/Cmd para enviar
        setTimeout(() => {
            const textarea = document.getElementById('novo-comentario');
            if (textarea) {
                textarea.addEventListener('keydown', (e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        postarComentario(filmeTitulo, filmeId);
                    }
                });
            }
        }, 100);
    }

    // Armazenar referência para limpeza posterior
    comentariosRef = db.ref(path);
    comentariosRef.on('value', (snapshot) => {
        container.innerHTML = '';
        const dados = snapshot.val();
        if (!dados || Object.keys(dados).length === 0) {
            container.innerHTML = '<p class="sem-comentarios">Nenhum comentário ainda. Seja o primeiro a comentar!</p>';
            return;
        }
        
        const comentariosArray = [];
        snapshot.forEach(childSnapshot => {
            comentariosArray.push({
                id: childSnapshot.key,
                ...childSnapshot.val()
            });
        });
        
        comentariosArray.reverse().forEach(c => {
            const div = document.createElement('div');
            div.className = 'comentario-item';
            const textoSeguro = (c.texto || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            
            // Verificar se o usuário pode remover
            const podeRemover = usuarioLogado && (usuarioLogado.email === ADMIN_EMAIL || usuarioLogado.nome === c.usuario);
            const botaoRemover = podeRemover ? 
                `<button class="btn-remover-comentario" onclick="removerComentario('${c.id}', ${filmeId})" title="Remover comentário">✕</button>` : 
                '';
            
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
                    <div style="flex: 1;">
                        <div class="com-header"><strong>${c.usuario || 'Anônimo'}</strong><span>${c.data || 'Sem data'}</span></div>
                        <p>${textoSeguro}</p>
                    </div>
                    ${botaoRemover}
                </div>
            `;
            container.appendChild(div);
        });
        
        // Auto-scroll para o último comentário
        setTimeout(() => {
            container.scrollTop = container.scrollHeight;
        }, 50);
    });
}

function postarComentario(filmeTitulo, filmeId) {
    const textarea = document.getElementById('novo-comentario');
    if (!textarea) return;
    
    const txt = textarea.value.trim();
    if (!txt) {
        alert('Por favor, escreva um comentário antes de enviar.');
        return;
    }
    if (!usuarioLogado) {
        abrirModalLogin();
        return;
    }
    
    const path = 'comentarios/filme_' + filmeId;
    const botao = textarea.nextElementSibling;
    const textoOriginal = botao.innerText;
    botao.innerText = '⏳ Enviando...';
    botao.disabled = true;
    
    db.ref(path).push({
        usuario: usuarioLogado.nome,
        email: usuarioLogado.email,
        texto: txt,
        data: new Date().toLocaleDateString('pt-BR'),
        timestamp: Date.now()
    }).then(() => {
        textarea.value = '';
        botao.innerText = textoOriginal;
        botao.disabled = false;
    }).catch((err) => {
        alert('Erro ao enviar comentário: ' + err.message);
        botao.innerText = textoOriginal;
        botao.disabled = false;
    });
}

function removerComentario(comentarioId, filmeId) {
    if (!confirm('Tem certeza que deseja remover este comentário?')) {
        return;
    }
    
    if (!usuarioLogado) {
        alert('Você precisa estar logado para remover comentários.');
        return;
    }
    
    const path = 'comentarios/filme_' + filmeId + '/' + comentarioId;
    
    db.ref(path).remove()
        .then(() => {
            // O listener do Firebase atualizará automaticamente
        })
        .catch((err) => {
            console.error('Erro ao remover comentário:', err);
            alert('Erro ao remover comentário: ' + err.message);
        });
}

// ── Funções de Interface ─────────────────────────────
function abrirFilme(titulo, filmeId) {
    const filme = filmes.find(f => f.titulo === titulo);
    if (!filme) return;
    document.getElementById('filmeTitulo').innerText = filme.titulo;
    document.getElementById('filmeCategoria').innerText = filme.categoria;
    document.getElementById('filmeSinopse').innerText = filme.sinopse;
    document.getElementById('filmeNota').innerText = `⭐ ${filme.nota}`;
    document.getElementById('filmeAno').innerText = filme.ano;
    document.getElementById('filmeDiretor').innerText = filme.diretor;
    document.getElementById('filmeElenco').innerText = filme.elenco;
    document.getElementById('filmeImagem').src = filme.imagem;
    document.getElementById('trailerContainer').innerHTML = `<iframe src="${filme.trailer}" frameborder="0" allowfullscreen></iframe>`;
    renderizarComentarios(filme.titulo, filmeId);
    document.getElementById('overlay').style.display = 'flex';
}

function fecharFilme() {
    document.getElementById('overlay').style.display = 'none';
    document.getElementById('trailerContainer').innerHTML = '';
    // Remover listener de comentários ao fechar
    if (comentariosRef) {
        comentariosRef.off('value');
        comentariosRef = null;
    }
}

function abrirModalLogin() { document.getElementById('overlayLogin').style.display = 'flex'; }
function fecharModalLogin() { document.getElementById('overlayLogin').style.display = 'none'; }
function alternarForm(tipo) {
    const isCad = tipo === 'cadastro';
    document.getElementById('form-login').style.display = isCad ? 'none' : 'block';
    document.getElementById('form-cadastro').style.display = isCad ? 'block' : 'none';
    document.getElementById('modal-titulo').innerText = isCad ? 'Criar Conta' : 'Entrar no CineVerse';
}

function pesquisarFilmes() {
    const termo = document.getElementById('pesquisaInput').value.toLowerCase();
    renderizarFilmes(filmes.filter(f => f.titulo.toLowerCase().includes(termo)));
}

function filtrarCategoria(cat) {
    renderizarFilmes(cat === 'Todos' ? filmes : filmes.filter(f => f.categoria === cat));
}

function curtirFilme(e) {
    if (!usuarioLogado) { abrirModalLogin(); return; }
    const t = document.getElementById('filmeTitulo').innerText;
    favoritos = favoritos.includes(t) ? favoritos.filter(i => i !== t) : [...favoritos, t];
    salvarDadosUsuario();
}

function assistirDepois(e) {
    if (!usuarioLogado) { abrirModalLogin(); return; }
    const t = document.getElementById('filmeTitulo').innerText;
    assistirDepoisLista = assistirDepoisLista.includes(t) ? assistirDepoisLista.filter(i => i !== t) : [...assistirDepoisLista, t];
    salvarDadosUsuario();
}

function mostrarFavoritos() { renderizarFilmes(filmes.filter(f => favoritos.includes(f.titulo))); }
function mostrarAssistirDepois() { renderizarFilmes(filmes.filter(f => assistirDepoisLista.includes(f.titulo))); }
