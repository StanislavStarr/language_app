from xml.etree.ElementTree import Element, ParseError

from defusedxml import DefusedXmlException
from defusedxml.ElementTree import fromstring

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.model import BookParseError


def local_name(element: Element) -> str:
    return element.tag.rsplit("}", 1)[-1] if isinstance(element.tag, str) else ""


def parse_xml(data: bytes) -> Element:
    try:
        return fromstring(data)
    except (DefusedXmlException, ParseError, ValueError, RecursionError) as error:
        raise BookParseError(BookErrorCode.CORRUPTED_FILE) from error


def descendants(element: Element, name: str) -> list[Element]:
    return [node for node in element.iter() if local_name(node) == name]
