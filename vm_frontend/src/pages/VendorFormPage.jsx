import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import api from '../services/api';

const VendorFormPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [formConfig, setFormConfig] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState({});

  // 1. Fetch Configuration & Initial Draft State
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const response = await api.get(`/vendors/form/${token}`);
        setFormConfig(response.data.form_config);

        // Dynamically populate Formik initial values allowing dynamic defaults
        const initialVals = { ...response.data.prefilled_data };
        response.data.form_config.forEach(section => {
          section.fields.forEach(field => {
            if (initialVals[field.name] === undefined) {
              initialVals[field.name] = '';
            }
          });
        });

        formik.setValues(initialVals);
      } catch (err) {
        setErrorMsg(err.response?.data?.detail || "Invalid or Expired Onboarding Link.");
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // 2. Dynamic Yup Validation Builder
  const isFieldVisible = (field, values) => {
    if (field.enabled === false) return false;
    if (field.depends_on && values) {
      // Check the current formik values to see if the dependency is met
      return values[field.depends_on.field] === field.depends_on.value;
    }
    return true;
  };

  const getValidationSchema = () => {
    if (formConfig.length === 0) return Yup.object();

    // Validate everything logically except globally disabled fields
    const fieldsToValidate = currentStep === formConfig.length
      ? formConfig.flatMap(s => s.fields.filter(f => f.enabled !== false))
      : formConfig[currentStep].fields.filter(f => f.enabled !== false);

    const shape = {};
    fieldsToValidate.forEach(field => {
      let validator = Yup.string();
      if (field.type === 'email') validator = Yup.string().email('Invalid email address');
      if (field.regex) {
        validator = validator.matches(new RegExp(field.regex), `Invalid format for ${field.label}`);
      }

      if (field.depends_on) {
        // Native Yup Dependency validation
        validator = validator.when(field.depends_on.field, {
          is: field.depends_on.value,
          then: (schema) => field.required ? schema.required(`${field.label} is required`) : schema,
          otherwise: (schema) => schema.nullable().notRequired()
        });
      } else if (field.required) {
        validator = validator.required(`${field.label} is required`);
      }

      shape[field.name] = validator;

      // Inject conditional required validation for Dropdown "Others" inputs
      if (field.type === 'dropdown') {
        shape[`${field.name}_other`] = Yup.string().when(field.name, {
          is: 'Others',
          then: (schema) => schema.required('Please specify this value'),
          otherwise: (schema) => schema.nullable().notRequired()
        });
      }
    });
    return Yup.object().shape(shape);
  };

  // 3. Formik State Bindings
  const formik = useFormik({
    initialValues: {},
    enableReinitialize: false,
    validationSchema: getValidationSchema(),
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values) => {
      // If we're not on the preview step, just save Draft and move to next step natively
      if (currentStep < formConfig.length) {
        try {
          await api.post(`/vendors/save-draft/${token}`, values);
          setCurrentStep(c => c + 1);
        } catch (err) {
          const errorDetail = err.response?.data?.detail;
          alert(typeof errorDetail === 'string' ? errorDetail : 'Failed to save draft details.');
        }
        return;
      }

      // If we are on the preview step, do the Final Validation Submit
      setIsSubmitting(true);
      try {
        await api.post(`/vendors/submit/${token}`, values);
        navigate('/success');
      } catch (err) {
        const errorDetail = err.response?.data?.detail;
        alert(typeof errorDetail === 'string' ? errorDetail : 'Validation collision or duplicate encountered.');
      } finally {
        setIsSubmitting(false);
      }
    }
  });

  // 4. File Upload Handler Interceptor
  const handleFileUpload = async (e, fieldName) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingFiles(prev => ({ ...prev, [fieldName]: true }));
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post(`/vendors/upload/file?token=${token}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      // Store the returned URL in our dynamic form state matching the Mongo string requirement
      formik.setFieldValue(fieldName, response.data.url, true);
    } catch (err) {
      alert(`Failed to upload ${fieldName}`);
    } finally {
      setUploadingFiles(prev => ({ ...prev, [fieldName]: false }));
    }
  };

  if (loading) return <div className="page-wrapper">Loading secure portal...</div>;
  if (errorMsg) return (
    <div className="page-wrapper">
      <div className="glass-card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
        <h2 style={{ color: 'var(--error)', marginBottom: '1rem' }}>Access Denied</h2>
        <p style={{ color: 'var(--text-muted)' }}>{errorMsg}</p>
      </div>
    </div>
  );

  const isPreviewPhase = currentStep === formConfig.length;
  const currentSectionConfig = isPreviewPhase ? null : formConfig[currentStep];

  return (
    <div className="page-wrapper" style={{ alignItems: 'flex-start', paddingTop: '4rem' }}>
      <div className="glass-card" style={{ maxWidth: '800px', width: '100%' }}>

        {/* Progress Display */}
        <div style={{ marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.5rem' }}>
            <img src="/Logo.png" alt="Logo" style={{ height: '40px', borderRadius: '4px' }} />
            <h1 style={{ color: 'var(--primary)', margin: 0 }}>Vendor Onboarding Platform</h1>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', color: 'var(--text-muted)' }}>
            <span>Step {currentStep + 1} of {formConfig.length + 1}</span>
            <span>{isPreviewPhase ? "Final Preview" : currentSectionConfig.section}</span>
          </div>
          {/* Progress Bar natively */}
          <div style={{ height: '6px', background: 'var(--border-color)', borderRadius: '3px', marginTop: '0.5rem', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              background: 'var(--success)',
              width: `${((currentStep) / (formConfig.length)) * 100}%`,
              transition: 'width 0.3s ease'
            }}></div>
          </div>
        </div>

        <form onSubmit={formik.handleSubmit}>

          {/* DYNAMIC FIELD RENDERING */}
          {!isPreviewPhase && currentSectionConfig.fields.filter(f => isFieldVisible(f, formik.values)).map((field) => (
            <div className="input-group" key={field.name} style={{ marginBottom: '1.5rem' }}>
              <label className="input-label" htmlFor={field.name}>
                {field.label} {field.required && <span style={{ color: 'var(--error)' }}>*</span>}
              </label>
              {field.note && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem', whiteSpace: 'pre-wrap' }}>
                  {field.note}
                </div>
              )}

              {field.type === 'dropdown' ? (
                <>
                  <select
                    id={field.name}
                    name={field.name}
                    className="input-field"
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values[field.name]}
                    style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)' }}
                  >
                    <option value="" disabled>Select an option</option>
                    {field.options.map(opt => (
                      <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                    ))}
                  </select>
                  {formik.values[field.name] === "Others" && (
                    <div style={{ marginTop: '0.8rem' }}>
                      <label className="input-label" htmlFor={`${field.name}_other`}>
                        Please Specify <span style={{ color: 'var(--error)' }}>*</span>
                      </label>
                      <input
                        id={`${field.name}_other`}
                        name={`${field.name}_other`}
                        type="text"
                        placeholder="Please specify..."
                        className="input-field"
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        value={formik.values[`${field.name}_other`] || ''}
                      />
                    </div>
                  )}
                </>
              ) : field.type === 'file' ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                    {!formik.values[field.name] ? (
                      <input
                        type="file"
                        id={field.name}
                        className="input-field"
                        style={{ flex: 1 }}
                        onChange={(e) => handleFileUpload(e, field.name)}
                      />
                    ) : (
                      <>
                        <div style={{ color: 'var(--success)', fontSize: '0.9rem', fontWeight: 'bold' }}>✓ Document Safely Uploaded</div>
                        <button
                          type="button"
                          onClick={() => formik.setFieldValue(field.name, '')}
                          style={{ background: 'var(--primary)', color: '#fff', border: 'none', padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
                        >
                          Change File
                        </button>
                      </>
                    )}
                    {uploadingFiles[field.name] && <span style={{ color: 'var(--primary)', fontSize: '0.8rem' }}>Uploading...</span>}
                  </div>
                </>
              ) : (
                <input
                  id={field.name}
                  name={field.name}
                  type={field.type}
                  placeholder={field.placeholder || ''}
                  className="input-field"
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values[field.name]}
                />
              )}

              {formik.touched[field.name] && formik.errors[field.name] && (
                <div className="error-text">{formik.errors[field.name]}</div>
              )}
            </div>
          ))}

          {/* PREVIEW RENDERING */}
          {isPreviewPhase && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
              <div style={{ padding: '1rem', border: '1px dashed var(--primary)', borderRadius: '8px', color: 'var(--text-muted)' }}>
                Please verify all data points below before hitting submit. Validation collisions (Duplicate PAN etc) will reject insertion.
              </div>

              {formConfig.map(section => (
                <div key={section.section} style={{ background: 'var(--bg-color)', padding: '1.5rem', borderRadius: '8px' }}>
                  <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                    {section.section}
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {section.fields.filter(f => isFieldVisible(f, formik.values)).map(field => (
                      <div key={field.name}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{field.label}</div>
                        <div style={{ fontWeight: '500' }}>
                          {field.type === 'file'
                            ? (formik.values[field.name] ? '✓ Document Uploaded' : 'Not Uploaded')
                            : (formik.values[field.name] || '-')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Display form-wide validation errors structurally if preview fails deep checks */}
              {Object.keys(formik.errors).length > 0 && (
                <div style={{ color: 'var(--error)', fontSize: '0.9rem', marginTop: '1rem' }}>
                  * Please go back. You have missing or invalid requirements. Check Form fields.
                </div>
              )}
            </div>
          )}

          {/* Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', width: 'auto' }}
              onClick={() => setCurrentStep(c => Math.max(0, c - 1))}
              disabled={currentStep === 0 || isSubmitting}
            >
              Back
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || uploadingFiles[Object.keys(uploadingFiles)[0]]}
              style={{ width: 'auto', background: isPreviewPhase ? 'var(--success)' : 'var(--primary)' }}
            >
              {isSubmitting ? 'Processing...' : (isPreviewPhase ? 'Final Submit' : 'Next Step')}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default VendorFormPage;
