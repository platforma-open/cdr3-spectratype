---
"@platforma-open/milaboratories.cdr3-spectratype": patch
"@platforma-open/milaboratories.cdr3-spectratype.workflow": patch
"@platforma-open/milaboratories.cdr3-spectratype.model": patch
"@platforma-open/milaboratories.cdr3-spectratype.ui": patch
"@platforma-open/milaboratories.cdr3-spectratype.kind": patch
---

- Spectratype calculation requests memory from the size of its input table instead of a fixed 16 GiB, so small datasets start sooner and large ones get the memory they need
- Small bug fixes and improvements
