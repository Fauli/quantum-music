"""Build the shareable project ZIP inside dist/, excluding local environments."""

from pathlib import Path
import zipfile


def package_project() -> Path:
    root = Path(__file__).resolve().parent
    destination = root / "dist" / "quantum-music.zip"
    destination.parent.mkdir(exist_ok=True)
    files = [path for path in root.iterdir() if path.is_file() and
             (path.suffix in (".py", ".md") or path.name.startswith("requirements") or path.name == ".gitignore")]
    for folder in ("tests", "examples", "docs"):
        files.extend(path for path in (root / folder).rglob("*") if path.is_file()
                     and not any(part.startswith(".") or part == "__pycache__" for part in path.relative_to(root).parts)
                     and path.suffix in (".py", ".mid", ".wav", ".json", ".txt", ".csv", ".md", ".mmd", ".png"))
    temporary = destination.with_suffix(".zip.tmp")
    with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as bundle:
        for path in sorted(files):
            if not path.is_symlink():
                bundle.write(path, Path(root.name) / path.relative_to(root))
    with zipfile.ZipFile(temporary) as bundle:
        if bundle.testzip() is not None:
            raise RuntimeError("Archive validation failed.")
    temporary.replace(destination)
    return destination


if __name__ == "__main__":
    print(package_project())
