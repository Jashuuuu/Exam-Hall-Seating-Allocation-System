import { useState, useRef, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import 'jspdf-autotable'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

const ROLL_NUMBER_REGEX = /^[A-Z0-9-]+$/

export default function UploadStudents() {
  const [students, setStudents] = useState([])
  const [previewData, setPreviewData] = useState([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [fileName, setFileName] = useState('')
  const [uploadStatus, setUploadStatus] = useState('')
  const [manualForm, setManualForm] = useState({ fullName: '', rollNumber: '', branch: '' })

  // Ingestion Intelligence State
  const [rawRows, setRawRows] = useState([])
  const [rawHeaders, setRawHeaders] = useState([])
  const [columnMapping, setColumnMapping] = useState({ fullName: '', rollNumber: '', branch: '' })
  const [isMappingRequired, setIsMappingRequired] = useState(false)
  const [mappingSource, setMappingSource] = useState('') // 'auto', 'saved', 'manual'
  const [syncResult, setSyncResult] = useState(null)
  const navigate = useNavigate()

  // Context & Extension State
  const [exams, setExams] = useState([])
  const [halls, setHalls] = useState([])
  const [selectedExam, setSelectedExam] = useState('')
  const [selectedHall, setSelectedHall] = useState('')
  const [exportValidOnly, setExportValidOnly] = useState(false)
  
  const fileRef = useRef()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [examsRes, hallsRes] = await Promise.all([
          API.get('/exams').catch(() => ({ data: [] })),
          API.get('/halls').catch(() => ({ data: [] }))
        ])
        setExams(examsRes.data || [])
        setHalls(hallsRes.data || [])
      } catch (err) {
        console.error('Metadata fetch failed:', err)
      }
    }
    fetchData()
  }, [])

  const handleFileUpload = (e) => {
    const file = e.dataTransfer?.files[0] || e.target.files[0]
    if (!file) return

    // Reset file input value so same file can be re-uploaded
    if (e.target) e.target.value = ''

    setFileName(file.name)
    setUploadStatus('Verifying headers...')
    setUploadProgress(40)

    const normalize = (val) => String(val || '').toLowerCase().replace(/[^a-z0-9]/g, '')

    const getSignature = (headers) => {
      return headers.map(h => normalize(h)).sort().join('|')
    }

    const saveMapping = (headers, mapping) => {
      const sig = getSignature(headers)
      const saved = JSON.parse(localStorage.getItem('manifest_mappings') || '{}')
      saved[sig] = mapping
      localStorage.setItem('manifest_mappings', JSON.stringify(saved))
    }

    const loadMapping = (headers) => {
      const sig = getSignature(headers)
      const saved = JSON.parse(localStorage.getItem('manifest_mappings') || '{}')
      return saved[sig] || null
    }

    const attemptAutoMapping = (headers) => {
      const groups = {
        fullName: ['name', 'student', 'std', 'full'],
        rollNumber: ['roll', 'reg', 'id', 'enroll', 'no'],
        branch: ['dept', 'branch', 'course', 'stream', 'program', 'department']
      }

      const mapping = { fullName: '', rollNumber: '', branch: '' }
      const confidence = { fullName: 0, rollNumber: 0, branch: 0 }

      headers.forEach(h => {
        const norm = normalize(h)
        Object.keys(groups).forEach(field => {
          if (norm === field.toLowerCase()) {
            mapping[field] = h
            confidence[field] = 1.0 // Perfect match
          } else if (groups[field].some(k => norm.includes(k))) {
            if (confidence[field] < 1.0) {
              mapping[field] = h
              confidence[field] = 0.5 // Partial match
            }
          }
        })
      })

      const totalConfidence = Object.values(confidence).reduce((a, b) => a + b, 0)
      const isAmbiguous = Object.values(mapping).some(v => Object.values(mapping).filter(x => x === v && v !== '').length > 1)
      const isComplete = Object.values(mapping).every(v => v !== '')

      return { mapping, confidence: totalConfidence, isComplete, isAmbiguous }
    }

    const initiateMapping = (headers, rows) => {
      setRawHeaders(headers)
      setRawRows(rows)
      
      const savedMapping = loadMapping(headers)
      if (savedMapping) {
        setColumnMapping(savedMapping)
        setMappingSource('saved')
        applyMapping(headers, rows, savedMapping)
        return
      }

      const { mapping, confidence, isComplete, isAmbiguous } = attemptAutoMapping(headers)
      setColumnMapping(mapping)
      
      if (!isComplete || isAmbiguous || confidence < 2.5) {
        setIsMappingRequired(true)
        setMappingSource('manual')
        setUploadStatus('Attention: Manual Mapping Required')
        setUploadProgress(60)
      } else {
        setMappingSource('auto')
        applyMapping(headers, rows, mapping)
      }
    }

    const applyMapping = (headers, rows, mapping) => {
      const jsonData = rows.map(row => {
        const obj = {}
        headers.forEach((h, idx) => {
          // If this header is mapped to a field, use the standardized key
          const fieldMatch = Object.keys(mapping).find(field => mapping[field] === h)
          if (fieldMatch) {
            obj[fieldMatch] = row[idx]
          } else {
            // Keep original for flexibility if needed
            obj[h] = row[idx]
          }
        })
        return obj
      })
      processData(jsonData)
    }

    const processData = (data) => {
      console.log('--- Manifest Intelligence Engine Processing ---')
      if (data.length === 0) {
        setUploadStatus('Error: Manifest is empty.')
        setUploadProgress(0)
        return
      }

      const mappedResults = data.map((row) => {
        return {
          fullName: String(row.fullName || row['Full Name'] || '').trim(),
          rollNumber: String(row.rollNumber || row['Roll Number'] || '').trim().toUpperCase(),
          branch: String(row.branch || row['Branch'] || row.department || row['Department'] || '').trim().toUpperCase(),
          saved: false
        }
      }).filter(s => s.fullName || s.rollNumber || s.branch)

      setPreviewData(prev => [...mappedResults, ...prev])
      setUploadProgress(100)
      setUploadStatus(`Success: Ingested ${mappedResults.length} students.`)
      setIsMappingRequired(false)
    }

    if (file.name.match(/\.csv$/i)) {
      Papa.parse(file, {
        header: false,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data.length > 0) {
            initiateMapping(results.data[0], results.data.slice(1))
          }
        },
        error: () => setUploadStatus('Critical: Failed to parse CSV structure.')
      })
    } else if (file.name.match(/\.xlsx?$/i)) {
      const reader = new FileReader()
      reader.onload = (evt) => {
        try {
          const data = evt.target.result
          const workbook = XLSX.read(data, { type: 'binary' })
          const worksheet = workbook.Sheets[workbook.SheetNames[0]]
          
          // Step 1: Read raw array-of-arrays to find the header row (don't assume row 1)
          const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' })
          console.log('--- Raw Excel Data Sample (Top 10) ---', rawRows.slice(0, 10))

          // Define keyword categories for high-confidence detection
          const groups = {
            name: ['name', 'student', 'std'],
            roll: ['roll', 'reg', 'id', 'enroll'],
            branch: ['dept', 'branch', 'course', 'stream', 'program', 'department']
          }

          let headerIndex = -1

          // Step 2: Scan rows for headers (up to 40 rows for deep offsets)
          for (let i = 0; i < Math.min(rawRows.length, 40); i++) {
            const row = rawRows[i]
            if (!row || row.length < 3) continue // Heuristic: Headers usually have at least 3 columns
            
            const rowText = row.map(c => String(c || '').toLowerCase())
            
            // Check keyword coverage across groups
            const matchedGroups = Object.keys(groups).filter(groupKey => 
              rowText.some(cellText => groups[groupKey].some(k => cellText.includes(k)))
            )

            // Requirement: Keywords from at least 2 distinct categories
            if (matchedGroups.length >= 2) {
              // SAFEGUARD: Data Proximity Check
              // Ensure the next row isn't empty and doesn't look like just more labels
              const nextRow = rawRows[i + 1]
              if (nextRow && nextRow.some(c => String(c || '').trim() !== '')) {
                headerIndex = i
                console.log(`--- High Confidence Header Detected at Index: ${i} (Matched Groups: ${matchedGroups.join(', ')})`)
                break
              } else {
                console.warn(`--- Potential Header at Index ${i} rejected: No data proximity.`)
              }
            }
          }

          if (headerIndex === -1) {
            setUploadStatus('Error: Could not confidently detect headers.')
            setUploadProgress(0)
            alert('Manifest Discovery Failed: Could not find a row with both Name and Roll/Reg headers. Please ensure your Excel file has clear column labels in the first 40 rows.')
            return
          }

          // Step 3: Extract headers and initiate intelligent mapping
          const rawHeaders = rawRows[headerIndex]
          const dataRows = rawRows.slice(headerIndex + 1)

          initiateMapping(rawHeaders, dataRows)
        } catch (e) {
          console.error('Excel Parsing Failure:', e)
          setUploadStatus('Critical: Failed to parse Excel structure.')
        }
      }
      reader.readAsBinaryString(file)
    } else {
      setUploadStatus('File type not supported. Use .csv or .xlsx')
    }
  }

  const handleCellEdit = (index, field, value) => {
    const updatedData = [...previewData]
    updatedData[index][field] = field === 'rollNumber' ? value.toUpperCase() : value
    setPreviewData(updatedData)
  }

  const handleDeleteRow = (index) => {
    setPreviewData(prev => prev.filter((_, i) => i !== index))
  }

  const handleAddRow = () => {
    setPreviewData(prev => [{ fullName: '', rollNumber: '', branch: '', saved: false }, ...prev])
  }

  const handleManualAdd = (e) => {
    e.preventDefault()
    if (!manualForm.fullName || !manualForm.rollNumber || !manualForm.branch) return
    const newStudent = { ...manualForm, rollNumber: manualForm.rollNumber.toUpperCase(), saved: false }
    setPreviewData(prev => [newStudent, ...prev])
    setManualForm({ fullName: '', rollNumber: '', branch: '' })
  }

  // Stricter Validation & Duplicate Blocking
  const validationErrors = useMemo(() => {
    const errors = []
    const rollNumbers = new Set()
    const duplicateRolls = new Set()

    previewData.forEach((s, i) => {
      const rowErrors = {}
      if (!s.fullName) rowErrors.fullName = 'Missing Name'
      if (!s.rollNumber) rowErrors.rollNumber = 'Missing Roll No'
      if (s.rollNumber && !ROLL_NUMBER_REGEX.test(s.rollNumber)) rowErrors.rollNumber = 'Invalid Format'

      // Duplicate detection
      if (s.rollNumber) {
        if (rollNumbers.has(s.rollNumber)) {
          duplicateRolls.add(s.rollNumber)
        }
        rollNumbers.add(s.rollNumber)
      }

      if (!s.branch) rowErrors.branch = 'Missing Branch'
      errors[i] = rowErrors
    })

    // Mark specific rows as duplicates
    previewData.forEach((s, i) => {
      if (duplicateRolls.has(s.rollNumber)) {
        errors[i].rollNumber = (errors[i].rollNumber || '') + ' Duplicate'
      }
    })

    return errors
  }, [previewData])

  const isDataValid = useMemo(() => {
    if (previewData.length === 0) return false
    return validationErrors.every(err => Object.keys(err).length === 0)
  }, [previewData, validationErrors])

  const getFilteredData = () => {
    if (!exportValidOnly) return previewData
    return previewData.filter((_, i) => Object.keys(validationErrors[i]).length === 0)
  }

  const handleExportCSV = () => {
    const dataToExport = getFilteredData()
    if (dataToExport.length === 0) {
      alert('No valid rows to export.')
      return
    }

    const csvData = dataToExport.map(s => ({
      'Full Name': s.fullName,
      'Roll Number': s.rollNumber,
      'Branch': s.branch
    }))

    // Add Metadata header logic if needed here
    const csv = Papa.unparse(csvData)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    const contextStr = `${selectedExam || 'Unassigned'}_${selectedHall || 'Unassigned'}`
    link.setAttribute('download', `Examinee_Manifest_${contextStr}_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleExportPDF = () => {
    const dataToExport = getFilteredData()
    if (dataToExport.length === 0) {
      alert('No valid rows to export.')
      return
    }

    const doc = new jsPDF()
    const timestamp = new Date().toLocaleString()
    const examName = exams.find(e => e._id === selectedExam)?.examName || 'Unassigned'
    const hallName = halls.find(h => h._id === selectedHall)?.hallName || 'Unassigned'

    doc.setFontSize(22)
    doc.setTextColor(33, 33, 33)
    doc.text('Examinee Manifest Report', 14, 22)

    doc.setFontSize(10)
    doc.setTextColor(100)
    doc.text(`Exam: ${examName}`, 14, 32)
    doc.text(`Hall: ${hallName}`, 14, 37)
    doc.text(`Generated: ${timestamp}`, 14, 42)
    doc.text(`Student Count: ${dataToExport.length} (Active/Valid)`, 14, 47)

    const tableData = dataToExport.map((s, i) => [
      i + 1,
      s.fullName,
      s.rollNumber,
      s.branch
    ])

    doc.autoTable({
      startY: 55,
      head: [['#', 'Full Name', 'Roll Number', 'Branch']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [103, 80, 164], fontSize: 10, cellPadding: 4 },
      styles: { fontSize: 9, cellPadding: 3 },
      margin: { top: 55 }
    })

    doc.save(`Student_Manifest_${examName}_${hallName}.pdf`)
  }

  const handleCommit = async () => {
    if (!isDataValid) {
      alert('Please resolve all validation errors (highlighted in red) before saving.')
      return
    }
    setUploading(true)
    setUploadStatus('Syncing manifest with database...')
    try {
      const response = await API.post('/students/bulk', { 
        students: previewData,
        examId: selectedExam,
        hallId: selectedHall
      })
      
      const { added, hallName, examId, hallId } = response.data

      if (added > 0) {
        setUploadStatus(`Success: ${added} students synchronized to ${hallName}.`)
        setSyncResult({ added, hallName, examId, hallId })
        setPreviewData(prev => prev.map(s => ({ ...s, saved: true })))
        setUploadProgress(100)
      }
    } catch (err) {
      console.error('Commit Error:', err)
      setUploadStatus('Sync failed: ' + (err.response?.data?.message || err.message || 'Server error'))
      setUploadProgress(0)
    } finally {
      setUploading(false)
    }
  }

  const handleDownloadTemplate = () => {
    const templateData = [
      ['Full Name', 'Roll Number', 'Branch'],
      ['John Doe', 'CS2024001', 'COMPUTER SCIENCE'],
      ['Jane Smith', 'ME2024042', 'MECHANICAL'],
      ['Robert Wilson', 'EC2024089', 'ELECTRONICS']
    ]
    
    const ws = XLSX.utils.aoa_to_sheet(templateData)
    
    // Set column widths for professional look
    ws['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 20 }]

    const instructionData = [
      ['STUDENT MANIFEST TEMPLATE: FILLING GUIDELINES'],
      [''],
      ['FIELD / COLUMN', 'REQUIREMENT', 'VALIDATION RULE / EXAMPLE'],
      ['Full Name', 'Required', 'First and Last Name (e.g., John Doe)'],
      ['Roll Number', 'Required & Unique', 'Alphanumeric + Hyphens ONLY. No spaces. (e.g., CS-101)'],
      ['Branch', 'Required', 'Short or Full Form (e.g., CSE, MECHANICAL)'],
      [''],
      ['CRITICAL RULES:'],
      ['1. DO NOT modify the header names in the first row.'],
      ['2. Ensure no empty rows are present between data records.'],
      ['3. Our system cleans trailing spaces automatically, but avoids tabs or special characters.'],
      [''],
      ['Tip: This file will be scanned by our Intelligence Engine for instant mapping.']
    ]
    const wsInstructions = XLSX.utils.aoa_to_sheet(instructionData)
    wsInstructions['!cols'] = [{ wch: 20 }, { wch: 30 }, { wch: 40 }]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Student List")
    XLSX.utils.book_append_sheet(wb, wsInstructions, "How to Use")

    XLSX.writeFile(wb, "Standard_Student_Manifest_Template.xlsx")
  }

  return (
    <div className="min-h-screen bg-surface overflow-x-hidden">
      <Sidebar />
      <main className="lg:ml-64 min-h-screen flex flex-col transition-all duration-300">
        <TopNav />
        <div className="p-8 max-w-7xl mx-auto w-full">

          {/* Page Header */}
          <div className="mb-10">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight text-primary-fixed mb-2">Configure Student Manifest</h2>
            <p className="font-body text-on-surface-variant text-lg">Review and edit your examinee list before finalizing the seating database.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
            {/* Upload Area (Left) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-surface-container-low rounded-xl p-1 shadow-sm">
                <div
                  className="border-2 border-dashed border-outline-variant/40 rounded-lg p-12 flex flex-col items-center justify-center text-center group hover:border-primary/50 transition-all cursor-pointer bg-surface-container-low"
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                  onDrop={(e) => { e.preventDefault(); e.stopPropagation(); handleFileUpload(e); }}
                  onClick={() => fileRef.current?.click()}
                >
                  <input ref={fileRef} type="file" accept=".csv, .xlsx, .xls" className="hidden" onChange={handleFileUpload} />
                  <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                    <span className="material-symbols-outlined text-4xl text-primary">analytics</span>
                  </div>
                  <h3 className="font-headline text-xl font-bold mb-2">Import Student List</h3>
                  <p className="font-body text-on-surface-variant mb-8 max-w-sm">Drag files here to start the verification process. Inline editing will be enabled below.</p>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <button className="bg-primary text-on-primary px-8 py-3 rounded-xl shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all font-bold text-sm">
                      Select Manifest File
                    </button>
                    <button 
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDownloadTemplate(); }}
                      className="bg-surface-container-high text-on-surface px-8 py-3 rounded-xl border border-outline-variant/20 hover:bg-surface-bright transition-all font-bold text-sm flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">download</span>
                      Download Excel Template
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Commit Button & Info (Right) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-primary-container/30 rounded-xl p-6 border border-primary/20">
                <h4 className="font-headline text-xs font-bold uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">verified</span>
                  Validation Status
                </h4>
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-on-surface-variant">Detected Students</span>
                    <span className="font-bold">{previewData.length}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-on-surface-variant">Schema Compliant</span>
                    <span className={isDataValid ? 'text-green-500 font-bold' : 'text-error font-bold'}>
                      {isDataValid ? 'Yes' : 'Missing Info'}
                    </span>
                  </div>
                  <div className="h-[2px] bg-outline-variant/20 w-full my-2"></div>
                  <p className="text-[10px] text-on-surface-variant leading-relaxed">
                    Ensure all fields in the grid below are filled. Rows with red borders indicate missing data that will block the upload.
                  </p>
                </div>
              </div>

              {previewData.length > 0 && (
                <button
                  onClick={handleCommit}
                  disabled={uploading || !isDataValid || !selectedExam || !selectedHall || previewData.every(s => s.saved)}
                  className="w-full premium-gradient text-on-primary px-8 py-4 rounded-xl font-headline text-sm font-extrabold uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                >
                  {uploading ? 'Processing Loading...' : previewData.every(s => s.saved) ? 'Sync Completed' : !selectedExam || !selectedHall ? 'Select Exam & Hall to Sync' : `Confirm & Save ${previewData.length} records`}
                </button>
              )}
            </div>
          </div>
          
          {/* Ingestion Intelligence State (Existing sections continue...) */}
          
          {/* Post-Sync Success View */}
          {syncResult && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-surface/80 backdrop-blur-md animate-in fade-in duration-500">
              <div className="bg-surface-container-high max-w-lg w-full rounded-[2.5rem] p-10 shadow-2xl border border-primary/20 relative overflow-hidden text-center scale-up-center">
                <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                
                <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 animate-bounce-subtle">
                  <span className="material-symbols-outlined text-5xl text-primary">verified_user</span>
                </div>
                
                <h3 className="font-headline text-3xl font-black tracking-tight text-on-surface mb-2">Sync Completed!</h3>
                <p className="text-on-surface-variant mb-8">
                  <span className="font-black text-primary">{syncResult.added}</span> students have been successfully allocated to 
                  <span className="font-black text-on-surface ml-1">{syncResult.hallName}</span>.
                </p>

                <div className="flex flex-col gap-4">
                  <button 
                    onClick={() => navigate(`/seating-layout?exam=${syncResult.examId}&hall=${syncResult.hallId}`)}
                    className="premium-gradient text-on-primary w-full py-4 rounded-2xl font-headline font-black uppercase tracking-widest shadow-xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                  >
                    <span className="material-symbols-outlined">grid_view</span>
                    View in Hall Layout
                  </button>
                  <button 
                    onClick={() => {
                      setSyncResult(null)
                      setPreviewData([])
                      setUploadStatus('')
                    }}
                    className="bg-surface-container-highest text-on-surface-variant w-full py-4 rounded-2xl font-headline font-bold uppercase tracking-widest hover:bg-surface-bright transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Column Mapping Configuration (Intelligence Layer) */}
          {isMappingRequired && (
            <div className="grid grid-cols-1 mb-10 animate-in fade-in zoom-in duration-500">
              <div className="bg-surface-container-high rounded-3xl p-8 border border-primary/20 shadow-2xl relative overflow-hidden">
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
                
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-headline text-2xl font-black tracking-tight text-on-surface">Column Mapping Required</h3>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          mappingSource === 'auto' ? 'bg-primary/20 text-primary' : 
                          mappingSource === 'saved' ? 'bg-green-500/10 text-green-500' : 'bg-secondary/10 text-secondary'
                        }`}>
                          {mappingSource === 'saved' ? 'Restored from Storage' : mappingSource === 'auto' ? 'Confidence Review' : 'Manual Configuration'}
                        </span>
                      </div>
                      <p className="text-on-surface-variant text-sm">Our manifest discovery engine needs you to confirm the column relationships.</p>
                    </div>
                    <button 
                      onClick={() => setIsMappingRequired(false)}
                      className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center hover:bg-error/10 hover:text-error transition-all"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
                    {Object.keys(columnMapping).map((field) => (
                      <div key={field} className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-primary ml-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm">
                            {field === 'fullName' ? 'person' : field === 'rollNumber' ? 'badge' : 'domain'}
                          </span>
                          Target: {field === 'fullName' ? 'Full Name' : field === 'rollNumber' ? 'Roll Number' : 'Branch'}
                        </label>
                        <select 
                          value={columnMapping[field]}
                          onChange={(e) => setColumnMapping(prev => ({ ...prev, [field]: e.target.value }))}
                          className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-2xl px-5 py-4 text-sm font-headline font-bold focus:ring-4 focus:ring-primary/20 transition-all cursor-pointer"
                        >
                          <option value="">Select Column...</option>
                          {rawHeaders.map(h => (
                            <option key={h} value={h} disabled={Object.values(columnMapping).includes(h) && columnMapping[field] !== h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/10 mb-8">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant/60 mb-4 ml-1">Live Intelligence Preview (First 3 Rows)</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-separate border-spacing-y-2">
                        <thead>
                          <tr className="text-on-surface-variant/40 font-black uppercase tracking-tighter">
                            <th className="px-4 pb-2">Full Name</th>
                            <th className="px-4 pb-2">Roll Number</th>
                            <th className="px-4 pb-2">Branch</th>
                            <th className="px-4 pb-2">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rawRows.slice(0, 3).map((row, rIdx) => {
                            const fullNameVal = row[rawHeaders.indexOf(columnMapping.fullName)] || ''
                            const rollVal = row[rawHeaders.indexOf(columnMapping.rollNumber)] || ''
                            const branchVal = row[rawHeaders.indexOf(columnMapping.branch)] || ''
                            
                            const hasName = !!fullNameVal
                            const hasRoll = !!rollVal && ROLL_NUMBER_REGEX.test(String(rollVal).toUpperCase())
                            const hasBranch = !!branchVal
                            const isValid = hasName && hasRoll && hasBranch

                            return (
                              <tr key={rIdx} className="bg-surface-container-low/50 rounded-xl">
                                <td className={`px-4 py-3 rounded-l-xl border-l-2 ${!hasName && columnMapping.fullName ? 'border-error bg-error/5' : 'border-transparent'}`}>{fullNameVal || '—'}</td>
                                <td className={`px-4 py-3 border-l-2 ${!hasRoll && columnMapping.rollNumber ? 'border-error bg-error/5' : 'border-transparent'}`}>{rollVal || '—'}</td>
                                <td className={`px-4 py-3 border-l-2 ${!hasBranch && columnMapping.branch ? 'border-error bg-error/5' : 'border-transparent'}`}>{branchVal || '—'}</td>
                                <td className="px-4 py-3 rounded-r-xl">
                                  {(!columnMapping.fullName || !columnMapping.rollNumber || !columnMapping.branch) ? (
                                    <span className="text-[10px] font-bold text-on-surface-variant/30 italic">Unmapped</span>
                                  ) : isValid ? (
                                    <span className="flex items-center gap-1 text-green-500 font-extrabold uppercase tracking-widest text-[8px]">
                                      <span className="material-symbols-outlined text-[10px]">check_circle</span> Ready
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1 text-error font-extrabold uppercase tracking-widest text-[8px]">
                                      <span className="material-symbols-outlined text-[10px]">warning</span> Error
                                    </span>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => {
                        saveMapping(rawHeaders, columnMapping)
                        applyMapping(rawHeaders, rawRows, columnMapping)
                      }}
                      disabled={!columnMapping.fullName || !columnMapping.rollNumber || !columnMapping.branch}
                      className="bg-primary text-on-primary px-10 py-4 rounded-2xl font-headline text-sm font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                    >
                      Process with these mappings
                    </button>
                    <button 
                      onClick={() => {
                        setColumnMapping({ fullName: '', rollNumber: '', branch: '' })
                        setMappingSource('manual')
                      }}
                      className="bg-surface-container-highest text-on-surface-variant px-10 py-4 rounded-2xl font-headline text-sm font-black uppercase tracking-widest hover:bg-error/10 hover:text-error transition-all"
                    >
                      Reset Configuration
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Manifest Context & Intelligent Grid Control */}
          <div className="lg:col-span-12 mb-6">
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10 shadow-sm flex flex-col md:flex-row gap-6 items-center justify-between">
              <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
                <div className="space-y-1 min-w-[240px]">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">event</span> Assign to Exam
                  </label>
                  <select
                    value={selectedExam}
                    onChange={(e) => setSelectedExam(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
                  >
                    <option value="">Unassigned</option>
                    {exams.map(e => <option key={e._id} value={e._id}>{e.examName} ({e.subject})</option>)}
                  </select>
                </div>
                <div className="space-y-1 min-w-[240px]">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">meeting_room</span> Target Hall
                  </label>
                  <select
                    value={selectedHall}
                    onChange={(e) => setSelectedHall(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
                  >
                    <option value="">Unassigned</option>
                    {halls.map(h => <option key={h._id} value={h._id}>{h.hallName}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4 bg-surface-container-highest/20 px-6 py-3 rounded-2xl border border-outline-variant/5">
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Intelligent Export</p>
                  <p className="text-xs font-bold text-primary">Valid Rows Only</p>
                </div>
                <button
                  onClick={() => setExportValidOnly(!exportValidOnly)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${exportValidOnly ? 'bg-primary' : 'bg-surface-container-highest'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${exportValidOnly ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
            </div>
          </div>

          {/* Flexible Data Grid */}
          <div className="lg:col-span-12">
            <div className="bg-surface-container-low rounded-2xl overflow-hidden shadow-2xl border border-outline-variant/10">
              <div className="p-6 border-b border-white/5 bg-surface-container-high/30">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h4 className="font-headline text-lg font-bold">Interactive Manifest Grid</h4>
                    <p className="text-xs text-on-surface-variant">Edit rows directly before syncing. Changes are stored in memory until confirmed.</p>
                  </div>
                  <div className="flex gap-3">
                    {previewData.length > 0 && (
                      <div className="flex gap-2 mr-4 border-r border-outline-variant/10 pr-4">
                        <button onClick={handleExportCSV} className="flex items-center gap-2 bg-surface text-on-surface-variant border border-outline-variant/20 px-4 py-2 rounded-lg text-xs font-bold hover:bg-surface-bright transition-colors">
                          <span className="material-symbols-outlined text-sm text-green-500">csv</span>
                          Export CSV
                        </button>
                        <button onClick={handleExportPDF} className="flex items-center gap-2 bg-surface text-on-surface-variant border border-outline-variant/20 px-4 py-2 rounded-lg text-xs font-bold hover:bg-surface-bright transition-colors">
                          <span className="material-symbols-outlined text-sm text-error">picture_as_pdf</span>
                          Export PDF
                        </button>
                      </div>
                    )}
                    <button onClick={handleAddRow} className="flex items-center gap-2 bg-secondary-container text-on-secondary-container px-4 py-2 rounded-lg text-xs font-bold hover:bg-secondary-container/80 transition-colors">
                      <span className="material-symbols-outlined text-sm">add</span>
                      Add Blank Row
                    </button>
                    {previewData.length > 0 && (
                      <button onClick={() => setPreviewData([])} className="flex items-center gap-2 bg-error/10 text-error px-4 py-2 rounded-lg text-xs font-bold hover:bg-error/20 transition-colors">
                        <span className="material-symbols-outlined text-sm">delete_sweep</span>
                        Clear Grid
                      </button>
                    )}
                  </div>
                </div>

                {/* Manual Entry Form */}
                <form onSubmit={handleManualAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/10 shadow-sm">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1">Full Name</label>
                    <input
                      value={manualForm.fullName}
                      onChange={(e) => setManualForm({ ...manualForm, fullName: e.target.value })}
                      placeholder="e.g. John Doe"
                      className="w-full bg-surface border border-outline-variant/20 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 transition-all font-headline font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1">Roll Number</label>
                    <input
                      value={manualForm.rollNumber}
                      onChange={(e) => setManualForm({ ...manualForm, rollNumber: e.target.value })}
                      placeholder="e.g. ROLL123"
                      className="w-full bg-surface border border-outline-variant/20 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 transition-all font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1">Department</label>
                    <input
                      value={manualForm.department}
                      onChange={(e) => setManualForm({ ...manualForm, department: e.target.value })}
                      placeholder="e.g. CSE"
                      className="w-full bg-surface border border-outline-variant/20 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 transition-all uppercase"
                    />
                  </div>
                  <button
                    type="submit"
                    className="self-end bg-primary/10 text-primary border border-primary/20 hover:bg-primary hover:text-on-primary px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all duration-300"
                  >
                    Add to Grid
                  </button>
                </form>
              </div>

              <div className="overflow-x-auto max-h-[600px] custom-scrollbar">
                <table className="w-full text-left font-body text-sm border-separate border-spacing-0">
                  <thead className="bg-surface-container-high text-on-surface-variant uppercase tracking-widest text-[10px] font-bold sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-4 border-b border-outline-variant/10 w-16">#</th>
                      <th className="px-6 py-4 border-b border-outline-variant/10">Full Name</th>
                      <th className="px-6 py-4 border-b border-outline-variant/10">Roll Number</th>
                      <th className="px-6 py-4 border-b border-outline-variant/10">Department</th>
                      <th className="px-6 py-4 border-b border-outline-variant/10 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/5">
                    {previewData.length === 0 ? (
                      <tr>
                        <td className="px-6 py-32" colSpan={5}>
                          <div className="flex flex-col items-center justify-center text-center opacity-40">
                            <div className="w-20 h-20 rounded-full bg-surface-container-highest flex items-center justify-center mb-4">
                              <span className="material-symbols-outlined text-4xl">table_chart_off</span>
                            </div>
                            <p className="font-headline text-lg font-bold">No Data in Grid</p>
                            <p className="text-sm max-w-xs">Upload a file or add rows manually to begin configuring your student manifest.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      previewData.map((s, i) => (
                        <tr key={i} className="group hover:bg-surface-container-high/50 transition-colors">
                          <td className="px-6 py-4 text-xs font-bold text-on-surface-variant/40">{i + 1}</td>
                          <td className="px-4 py-3 relative">
                            <input
                              value={s.fullName}
                              onChange={(e) => handleCellEdit(i, 'fullName', e.target.value)}
                              placeholder="Full Name"
                              className={`w-full bg-surface-container-lowest/50 border ${validationErrors[i]?.fullName ? 'border-error bg-error/5' : 'border-outline-variant/20'} rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all`}
                            />
                            {validationErrors[i]?.fullName && (
                              <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-bold text-error uppercase pointer-events-none">
                                {validationErrors[i].fullName}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 relative">
                            <input
                              value={s.rollNumber}
                              onChange={(e) => handleCellEdit(i, 'rollNumber', e.target.value)}
                              placeholder="e.g. ROLL123"
                              className={`w-full bg-surface-container-lowest/50 border ${validationErrors[i]?.rollNumber ? 'border-error bg-error/5' : 'border-outline-variant/20'} rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all font-mono`}
                            />
                            {validationErrors[i]?.rollNumber && (
                              <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-bold text-error uppercase pointer-events-none">
                                {validationErrors[i].rollNumber}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 relative">
                            <input
                              value={s.department}
                              onChange={(e) => handleCellEdit(i, 'department', e.target.value)}
                              placeholder="Required"
                              className={`w-full bg-surface-container-lowest/50 border ${validationErrors[i]?.department ? 'border-error bg-error/5' : 'border-outline-variant/20'} rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all uppercase`}
                            />
                            {validationErrors[i]?.department && (
                              <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-bold text-error uppercase pointer-events-none">
                                {validationErrors[i].department}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              {s.saved ? (
                                <span className="material-symbols-outlined text-green-500 text-lg">check_circle</span>
                              ) : (
                                <button
                                  onClick={() => handleDeleteRow(i)}
                                  className="p-2 text-on-surface-variant hover:text-error transition-colors rounded-lg hover:bg-error/10"
                                >
                                  <span className="material-symbols-outlined text-lg">delete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {uploadStatus && (
                <div className={`p-4 text-center text-xs font-bold uppercase tracking-widest ${uploadStatus.toLowerCase().includes('error') ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'}`}>
                  {uploadStatus}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

