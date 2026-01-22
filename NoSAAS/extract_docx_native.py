
import zipfile
import re
import xml.etree.ElementTree as ET

def extract_text_from_docx(docx_path):
    try:
        with zipfile.ZipFile(docx_path) as docx:
            xml_content = docx.read('word/document.xml')
            tree = ET.fromstring(xml_content)
            
            # Namespace map usually found in docx 'word/document.xml'
            namespaces = {
                'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
            }
            
            text_parts = []
            for p in tree.iter():
                # w:t is the tag for "text" in Word XML
                if p.tag.endswith('}t'):
                    if p.text:
                        text_parts.append(p.text)
                # w:p indicates a paragraph, add a newline
                elif p.tag.endswith('}p'):
                    text_parts.append('\n')
            
            return ''.join(text_parts)
    except Exception as e:
        return f"Error: {str(e)}"

if __name__ == "__main__":
    print(extract_text_from_docx("Combined_User_Guide_Styled.docx"))
