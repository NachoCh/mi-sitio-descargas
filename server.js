const express = require('express');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Configuración para leer formularios y JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Configuración de Sesiones
app.use(session({
    secret: 'mi_clave_secreta_super_segura',
    resave: false,
    saveUninitialized: true
}));

// Configuración de Multer (Para guardar archivos con su nombre original)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Servir archivos estáticos de la carpeta 'public'
app.use(express.static('public'));
// Permitir la descarga de archivos desde 'uploads' pero solo a usuarios logueados
app.use('/downloads', (req, res, next) => {
    if (req.session.user) {
        next();
    } else {
        res.status(401).send('Acceso denegado. Por favor inicia sesión.');
    }
}, express.static('uploads'));

// --- RUTAS DE AUTENTICACIÓN ---

// Login
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (username === 'admin' && password === 'admin123') {
        req.session.user = { username: 'admin', role: 'admin' };
        return res.json({ success: true, redirect: '/admin.html' });
    } else if (username === 'usuario' && password === 'user123') {
        req.session.user = { username: 'usuario', role: 'user' };
        return res.json({ success: true, redirect: '/index.html' });
    } else {
        return res.json({ success: false, message: 'Credenciales incorrectas' });
    }
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/index.html');
});

// Verificar sesión actual
app.get('/api/current-user', (req, res) => {
    res.json(req.session.user || null);
});

// --- RUTAS DE ARCHIVOS ---

// Subir Archivo (Solo Admin)
// Subir Múltiples Archivos (Solo Admin)
app.post('/api/upload', upload.array('archivos'), (req, res) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).send('No autorizado');
    }
    if (!req.files || req.files.length === 0) {
        return res.status(400).send('No se seleccionó ningún archivo');
    }
    res.redirect('/admin.html');
});

// Listar Archivos disponibles
app.get('/api/files', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json([]);
    }
    const directoryPath = path.join(__dirname, 'uploads');
    fs.readdir(directoryPath, (err, files) => {
        if (err) {
            return res.status(500).send('No se pudieron leer los archivos');
        }
        // Devolvemos el nombre real y la ruta de descarga
        const fileList = files.map(file => ({
            name: file.substring(file.indexOf('-') + 1), // Quita el timestamp visualmente
            url: `/downloads/${file}`
        }));
        res.json(fileList);
    });
});
// Eliminar Archivo (Solo Admin)
app.post('/api/delete', (req, res) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'No autorizado' });
    }
    
    const { filename } = req.body;
    if (!filename) {
        return res.status(400).json({ success: false, message: 'Archivo no especificado' });
    }

    // Construimos la ruta segura del archivo en la carpeta uploads
    const filePath = path.join(__dirname, 'uploads', filename);

    // Verificamos si el archivo existe y lo borramos
    fs.unlink(filePath, (err) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'No se pudo eliminar el archivo' });
        }
        res.json({ success: true, message: 'Archivo eliminado correctamente' });
    });
});
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});