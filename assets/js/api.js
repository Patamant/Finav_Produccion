/** Cliente de la API de Apps Script. */
const Api = {
  url() {
    return (window.APP_CONFIG && window.APP_CONFIG.API_URL) || localStorage.getItem('finav_api_url') || '';
  },

  async call(action, data = {}, token = null) {
    const url = Api.url();
    if (!url) throw Object.assign(new Error('La URL de la API no está configurada.'), { code: 'NO_API' });
    let res;
    try {
      // text/plain evita la verificación previa CORS (preflight), no soportada por Apps Script
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data, token }),
        redirect: 'follow'
      });
    } catch (e) {
      throw Object.assign(new Error('No se pudo conectar con el servidor. Verifique su conexión a Internet.'), { code: 'NETWORK' });
    }
    let json;
    try { json = await res.json(); } catch (e) {
      throw Object.assign(new Error('Respuesta inválida del servidor (revise la URL de la API y el despliegue).'), { code: 'BAD_RESPONSE' });
    }
    if (!json.ok) throw Object.assign(new Error(json.error || 'Error desconocido'), { code: json.code });
    return json.data;
  }
};
