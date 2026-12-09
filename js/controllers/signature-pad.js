/**
 * COMPONENTE · PANEL DE FIRMA
 * Firma con el dedo, lápiz o mouse sobre un <canvas> (eventos pointer).
 * Exporta PNG con fondo transparente para incrustarlo en el acta PDF.
 */
class SignaturePad {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.drawing = false;
    this.empty = true;
    this.last = null;
    this._resize();
    this._bind();
  }

  _resize() {
    const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 480));
    const h = Math.max(120, Math.round(rect.height || 160));
    this.canvas.width = w * ratio;
    this.canvas.height = h * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.strokeStyle = '#0B1F4D';
    this.ctx.lineWidth = 2.2;
  }

  _point(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _bind() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => {
      e.preventDefault();
      c.setPointerCapture(e.pointerId);
      this.drawing = true;
      this.last = this._point(e);
      this.ctx.beginPath();
      this.ctx.arc(this.last.x, this.last.y, 1.1, 0, Math.PI * 2);
      this.ctx.fillStyle = '#0B1F4D';
      this.ctx.fill();
      this.empty = false;
    });
    c.addEventListener('pointermove', e => {
      if (!this.drawing) return;
      const p = this._point(e);
      this.ctx.beginPath();
      this.ctx.moveTo(this.last.x, this.last.y);
      this.ctx.lineTo(p.x, p.y);
      this.ctx.stroke();
      this.last = p;
    });
    const end = () => { this.drawing = false; this.last = null; };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', end);
  }

  clear() {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();
    this.empty = true;
  }

  isEmpty() {
    return this.empty;
  }

  // PNG reducido a lo dibujado (recorta márgenes vacíos) para que pese poco
  toDataURL() {
    const { width, height } = this.canvas;
    const data = this.ctx.getImageData(0, 0, width, height).data;
    let minX = width, minY = height, maxX = -1, maxY = -1;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (data[(y * width + x) * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return '';
    const pad = 8;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(width, maxX + pad); maxY = Math.min(height, maxY + pad);
    const out = document.createElement('canvas');
    const scale = Math.min(1, 600 / (maxX - minX));
    out.width = Math.round((maxX - minX) * scale);
    out.height = Math.round((maxY - minY) * scale);
    out.getContext('2d').drawImage(this.canvas, minX, minY, maxX - minX, maxY - minY, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
}

/**
 * Comprime una foto del celular a JPEG (máx. 1280 px) para guardarla como evidencia.
 * @param {File} file
 * @returns {Promise<string>} dataURL JPEG (< ~700 KB)
 */
function compressImage(file, maxSide = 1280) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) {
      reject(new Error('El archivo no es una imagen.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let quality = 0.72;
        let url = canvas.toDataURL('image/jpeg', quality);
        while (url.length > 700000 && quality > 0.3) {
          quality -= 0.1;
          url = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(url);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
