"""문서가 가리키는 경로, 문서 목록, 평문 접속 정보를 검사한다. 저장소 루트에서 실행한다."""
import re
import subprocess
import sys
from pathlib import Path

DOC_CITE = re.compile(r"(?<![\w/.-])docs/[\w./-]+\.md", re.ASCII)
CODE_PATH = re.compile(r"`((?:backend|frontend|scripts|docs|infra|android|\.github)/[\w./-]*)`", re.ASCII)
MD_LINK = re.compile(r"\]\((?!https?:|#|mailto:)([^)#\s]+)")
# 로컬 주소와 f-string 자리표시자는 제외한다.
CREDENTIAL = re.compile(r"(?:postgres(?:ql)?|redis)(?:\+\w+)?://[^\s:/{]*:[^\s@{<$*]+@(?!localhost|127\.|postgres\b|redis\b|host\b)")


def main() -> int:
    tracked = set(subprocess.check_output(["git", "ls-files", "-z"], text=True).split("\0")) - {""}
    dirs = {str(p) for f in tracked for p in Path(f).parents}
    errors = []

    for name in sorted(tracked):
        path = Path(name)
        if name == "scripts/check_docs.py" or path.is_symlink() or not path.is_file():
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        targets = set(DOC_CITE.findall(text))
        if name in ("CLAUDE.md", "README.md") or (name.startswith("docs/") and path.suffix == ".md"):
            targets |= set(CODE_PATH.findall(text))
            for link in MD_LINK.findall(text):
                if not (path.parent / link).exists():
                    errors.append(f"{name}: 링크 대상이 없다: {link}")
        errors += [f"{name}: 없는 경로를 가리킨다: {t}" for t in sorted(targets) if not t.endswith("/.env") and t not in tracked and t.rstrip("/") not in dirs]
        if CREDENTIAL.search(text):
            errors.append(f"{name}: 평문 접속 정보로 보이는 값이 있다")

    index = Path("docs/README.md").read_text(encoding="utf-8")
    for doc in sorted(t for t in tracked if t.startswith("docs/") and t.endswith(".md") and t != "docs/README.md"):
        if f"({doc.removeprefix('docs/')})" not in index:
            errors.append(f"docs/README.md: 목록에 없다: {doc}")

    print("\n".join(errors) or "문서 검사 통과")
    return bool(errors)


if __name__ == "__main__":
    sys.exit(main())
