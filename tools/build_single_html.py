"""Empaqueta l'eina en un sol fitxer HTML que s'obre amb doble clic, sense servidor.

Ús (des de la carpeta del projecte):
    python3 tools/build_single_html.py

Genera dist/espai-nuda.html, sempre en mode de prova (les dades es queden al navegador).
Necessita internet per carregar Preact i les fonts.
"""

import posixpath
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'dist' / 'espai-nuda.html'

# Ordre de dependències: cada mòdul només importa dels anteriors.
MODULES = [
    'js/domain.js',
    'js/supabase-config.js',
    'js/remote.js',
    'js/ui.js',
    'js/store.js',
    'js/views/bookingModals.js',
    'js/views/reserves.js',
    'js/views/meves.js',
    'js/views/cobraments.js',
    'js/views/ingressos.js',
    'js/views/finances.js',
    'js/views/professionals.js',
    'js/views/config.js',
    'js/views/login.js',
    'js/app.js',
]

IMPORT_RE = re.compile(r"import\s*\{([\s\S]*?)\}\s*from\s*'([^']+)';")
NS_IMPORT_RE = re.compile(r"import\s*\*\s*as\s+(\w+)\s+from\s*'([^']+)';")
EXPORT_RE = re.compile(r'^export\s+(?:async\s+)?(?:function|const|let)\s+(\w+)', re.M)


def lib_import():
    """L'import de Preact des del CDN, tal com és a js/lib.js."""
    src = (ROOT / 'js/lib.js').read_text()
    m = re.search(r"export\s*\{([\s\S]*?)\}\s*from\s*'([^']+)';", src)
    names = [n.strip() for n in m.group(1).split(',') if n.strip()]
    return f"import {{ {', '.join(names)} }} from '{m.group(2)}';\n__mods['js/lib.js'] = {{ {', '.join(names)} }};\n"


def convert(path):
    src = (ROOT / path).read_text()
    base = posixpath.dirname(path)

    def repl(m):
        names = ', '.join(n.strip() for n in m.group(1).split(',') if n.strip())
        target = posixpath.normpath(posixpath.join(base, m.group(2)))
        if target not in __known:
            raise SystemExit(f'{path}: import desconegut {m.group(2)}')
        return f"const {{ {names} }} = __mods['{target}'];"

    def repl_ns(m):
        target = posixpath.normpath(posixpath.join(base, m.group(2)))
        if target not in __known:
            raise SystemExit(f'{path}: import desconegut {m.group(2)}')
        return f"const {m.group(1)} = __mods['{target}'];"

    body = IMPORT_RE.sub(repl, src)
    body = NS_IMPORT_RE.sub(repl_ns, body)
    if path == 'js/supabase-config.js':
        # La versió en un sol fitxer és sempre la de prova: sense connexió a la base de dades.
        body = re.sub(r"(export const SUPABASE_\w+ = )'[^']*';", r"\1'';", body)
    exports = EXPORT_RE.findall(body)
    body = re.sub(r'^export\s+', '', body, flags=re.M)
    if 'export ' in body:
        raise SystemExit(f'{path}: queda un export sense convertir')
    return f"__mods['{path}'] = (() => {{\n{body}\nreturn {{ {', '.join(exports)} }};\n}})();\n"


__known = {'js/lib.js', *MODULES}


def main():
    html = (ROOT / 'index.html').read_text()
    css = (ROOT / 'css/styles.css').read_text()
    js = 'const __mods = {};\n' + lib_import() + ''.join(convert(p) for p in MODULES)

    html = html.replace('<link rel="stylesheet" href="css/styles.css" />', f'<style>\n{css}\n</style>')
    html = html.replace('<script type="module" src="js/app.js"></script>', f'<script type="module">\n{js}\n</script>')
    if 'href="css/styles.css"' in html or 'src="js/app.js"' in html:
        raise SystemExit("No s'han pogut incrustar els fitxers a index.html")

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html)
    print(f'Fet: {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
