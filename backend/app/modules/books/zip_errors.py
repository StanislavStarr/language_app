import zipfile
import zlib

ZIP_READ_ERRORS = (
    zipfile.BadZipFile,
    OSError,
    zlib.error,
    RuntimeError,
    NotImplementedError,
    EOFError,
)
