"""Prepare and verify a single release for Windows, the website and Android."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import os
import shutil
import subprocess
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

root = Path(__file__).resolve().parents[1]
android = '{http://schemas.android.com/apk/res/android}'
game = root / 'packaging/game.xml'
manifest = root / 'android/AndroidManifest.xml'
site = root / 'docs'
pages = [site / file for file in ('index.html', 'game.js', 'render.js')]


def require(condition, why):
    if not condition:
        raise SystemExit(why)


def android_code(version):
    require(re.fullmatch(r'[1-9]\d{0,4}\.(?:0|[1-9]\d?)\.(?:0|[1-9]\d?)', version),
            'Expected major.minor.patch with minor and patch below 100.')
    major, minor, patch = map(int, version.split('.'))
    return major * 10000 + minor * 100 + patch


def align(version):
    """Stamp the next version once, before building any edition."""
    code = android_code(version)
    previous = ET.parse(game).getroot().get('version')
    require(code >= android_code(previous), 'Version would move backwards.')
    replacements = {}
    for f in [game, manifest, root / 'game/source/car/kestrel_session.h', root / 'packaging/Package.ps1',
              root / 'packaging/START HERE.txt', root / 'README.md', root / 'android/README.md', root / 'VISUALS.md', *pages]:
        original = f.read_text(encoding='utf-8')
        if f.name == 'README.md':
            updated = original.replace('download/v' + previous + '/', 'download/v' + version + '/')
            updated = updated.replace('Kestrel-v' + previous + '-', 'Kestrel-v' + version + '-')
            updated = updated.replace('## Inside v' + previous, '## Inside v' + version)
        elif f.name == 'kestrel_session.h':
            updated = original.replace('replay_version[]="'+previous+'"', 'replay_version[]="'+version+'"')
        elif f == manifest:
            updated = re.sub(r'android:versionName="[^"]+"', f'android:versionName="{version}"', original)
            updated = re.sub(r'android:versionCode="\d+"', f'android:versionCode="{code}"', updated)
        elif f in pages:
            updated = re.sub(r'\?v=[\d.]+', f'?v={version}', original)
            updated = re.sub(r'application-version" content="[^"]+"',
                             f'application-version" content="{version}"', updated)
        else:
            updated = original.replace(previous, version)
        if updated != original:
            replacements[f] = updated
    for f, data in replacements.items():
        f.write_bytes(data.encode('utf-8'))


def verify_sources(version):
    session = (root / 'game/source/car/kestrel_session.h').read_text(encoding='utf-8')
    require('replay_version[]="'+version+'"' in session, 'Native replay version mismatch')
    info = ET.parse(manifest).getroot()
    require(info.get(android+'versionName') == version and
            info.get(android+'versionCode') == str(android_code(version)), 'Android version mismatch')
    require(f'name="application-version" content="{version}"' in pages[0].read_text(encoding='utf-8'),
            'Website version mismatch')
    for f in pages:
        keys = re.findall(r'\?v=([\d.]+)', f.read_text(encoding='utf-8'))
        require(set(keys) == {version}, f'Stale web asset references in {f.name}')
    for f in ['packaging/START HERE.txt', 'packaging/Package.ps1', 'README.md', 'VISUALS.md']:
        require(version in (root / f).read_text(encoding='utf-8'), f'Stale version in {f}')


def archive_web(output, version):
    with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=5) as z:
        for f in sorted(site.rglob('*')):
            if f.is_file():
                name = 'Kestrel-Web/site/' + f.relative_to(site).as_posix()
                z.write(f, name, compress_type=ZIP_STORED if f.suffix == '.bin' else ZIP_DEFLATED)
        for name in ('license.md', 'license_faq.md', 'CREDITS.md'):
            z.write(root / name, 'Kestrel-Web/' + name)
        help_text = (root / 'packaging/web-start.txt').read_text(encoding='utf-8')
        z.writestr('Kestrel-Web/START HERE.txt', help_text.replace('@VERSION@', version))


def verify_output(folder, version, aapt, unsigned=False):
    stem = 'Kestrel-v' + version + '-'
    files = [folder / (stem + suffix) for suffix in ('Windows-x64.zip', 'Web.zip', 'Android.apk')]
    if unsigned:
        files[2] = folder / (stem + 'Android-unsigned.apk')
    win, web, apk = files
    for f in files:
        require(f.is_file(), f'Missing {f.name}')
        with ZipFile(f) as z:
            require(z.testzip() is None, f'Damaged {f.name}')
            require(len(z.namelist()) == len(set(z.namelist())), f'Duplicate entries in {f.name}')
    badging = subprocess.check_output([str(aapt), 'dump', 'badging', str(apk)]).decode('utf-8')
    require(f"versionName='{version}'" in badging and f"versionCode='{android_code(version)}'" in badging,
            'The packaged Android version is stale.')
    if not unsigned:
        signer = Path(shutil.which(str(aapt)) or aapt).parent / 'lib' / 'apksigner.jar'
        java = str(Path(os.environ['JAVA_HOME']) / 'bin' / 'java') if os.environ.get('JAVA_HOME') else 'java'
        certificates = subprocess.check_output([java, '-jar', str(signer), 'verify', '--print-certs', str(apk)])
        require(b'certificate SHA-256 digest: ebbe82174d733b3dec3b61edabe6cc2fbe8c8d26c20b2106898a997a6d01a5d5'
                in certificates, 'Signing certificate differs from v1.5.0')
    with ZipFile(win) as w, ZipFile(web) as b, ZipFile(apk) as a:
        require('classes.dex' in a.namelist(), 'Missing Android DEX')
        require("name='io.github.nathanpannn.kestrel'" in badging, 'Unexpected Android package')
        require(ET.fromstring(w.read('Kestrel/game.xml')).get('version') == version,
                'The packaged Windows version is stale.')
        require('Kestrel/Kestrel.exe' in w.namelist(), 'Missing Windows game')
        shaders = [n for n in w.namelist() if n.startswith('Kestrel/cache/shaders/dxc/') and n.endswith('.bin')]
        require(shaders and all(w.getinfo(n).file_size for n in shaders),
                'Missing or empty precompiled DirectX shaders')
        require(not any(n.startswith(('Kestrel/logs/', 'Kestrel/cache/')) and n not in shaders
                        for n in w.namelist() if not n.endswith('/')),
                'Windows package includes run logs or a machine-specific cache')
        expected = {p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()}
        for package, prefix, names in [(b, 'Kestrel-Web/site/', expected),
                                       (a, 'assets/game/', expected - {'.nojekyll'})]:
            files_in_package = {n[len(prefix):] for n in package.namelist()
                                if n.startswith(prefix) and not n.endswith('/')}
            require(files_in_package == names, f'Unexpected site inventory in {prefix}')
        for f in site.rglob('*'):
            if not f.is_file():
                continue
            key = f.relative_to(site).as_posix()
            data = b.read('Kestrel-Web/site/' + key)
            source = f.read_bytes()
            # Git may convert line endings on the signer's checkout. Only
            # normalize text against source. Both packages must match exactly.
            if f.suffix in ('.html', '.css', '.txt', '.svg', '.webmanifest', '.js', '.json') or key == '.nojekyll':
                matches = source.replace(b'\r\n', b'\n') == data.replace(b'\r\n', b'\n')
            else:
                matches = source == data
            require(matches, 'Web mismatch in ' + key)
            if key != '.nojekyll':
                require(a.read('assets/game/' + key) == data, 'APK mismatch in ' + key)
        prefix = 'Kestrel/resources/kestrel/'
        require(w.read(prefix + 'meshes/foliage.rgba') == gzip.decompress(b.read('Kestrel-Web/site/assets/foliage.bin')),
                'The shared foliage atlas differs between editions.')
        require(w.read(prefix + 'meshes/decals.rgba') == gzip.decompress(b.read('Kestrel-Web/site/assets/decals.bin')),
                'The shared decal atlas differs between editions.')
        for wheel in ('forged', 'forged_gt', 'forged_r', 'forged_s'):
            require(prefix+'meshes/'+wheel+'.ksm' in w.namelist() and
                    (site / 'assets' / (wheel+'.bin')).is_file(), 'Missing wheel ' + wheel)
        for car, mesh in [('kestrel', 'berlinetta'), ('meridian', 'meridian'),
                          ('vela', 'vela'), ('swift', 'swift')]:
            require(prefix + f'cars/{car}/{car}.car' in w.namelist() and
                    prefix + f'meshes/{mesh}.ksm' in w.namelist() and
                    (site / 'assets' / (mesh + '.bin')).is_file(), 'Missing vehicle ' + car)
        routes = {Path(n).stem for n in w.namelist() if n.startswith(prefix+'routes/') and n.endswith('.txt')}
        require(routes and routes == {p.stem for p in (site / 'assets').glob('*.json')},
                'The course lists differ between editions.')
        for name in routes:
            points = [list(map(float, line.split())) for line in w.read(prefix+'routes/'+name+'.txt').splitlines()]
            require(w.read(prefix+'cards/'+name+'.jpg') == b.read('Kestrel-Web/site/assets/'+name+'.jpg'),
                    'Circuit preview mismatch on ' + name)
            require(points == json.loads(a.read(f'assets/game/assets/{name}.json')), 'Route mismatch on ' + name)
            require(prefix+'meshes/'+name+'.ksm' in w.namelist() and (site/'assets'/(name+'.bin')).is_file(),
                    'Missing scenery for ' + name)
    for f in files:
        print(hashlib.sha256(f.read_bytes()).hexdigest(), f.name)
    if unsigned:
        print(f'Checked v{version} staging files for {len(routes)} courses. Android signing is still required.')
    else:
        print(f'Verified one v{version} release with all three editions and {len(routes)} matching courses.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--set-version', metavar='X.Y.Z')
    parser.add_argument('--web', type=Path, help='Write the web archive into this directory.')
    verification = parser.add_mutually_exclusive_group()
    verification.add_argument('--verify-unsigned', type=Path, help='Check staging archives before Android signing.')
    verification.add_argument('--verify', type=Path, help='Check all three finished downloads in this directory.')
    parser.add_argument('--aapt', type=Path, default=Path('aapt2'), help='Path to Android SDK aapt2.')
    args = parser.parse_args()
    if args.set_version:
        align(args.set_version)
    version = ET.parse(game).getroot().get('version')
    verify_sources(version)
    print('Source version v' + version)
    if args.web:
        args.web.mkdir(parents=True, exist_ok=True)
        archive_web(args.web / f'Kestrel-v{version}-Web.zip', version)
    if args.verify_unsigned:
        verify_output(args.verify_unsigned, version, args.aapt, unsigned=True)
    if args.verify:
        verify_output(args.verify, version, args.aapt)
