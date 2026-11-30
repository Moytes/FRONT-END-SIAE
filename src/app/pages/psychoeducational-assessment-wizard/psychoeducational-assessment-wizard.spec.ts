import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PsychoeducationalAssessmentWizard } from './psychoeducational-assessment-wizard';
import { PsicologiaService } from '../../core/services/psicologia.service';
import { PsychoService } from '../../core/services/psycho.service';
import { StudentListItem } from '../../core/models/api-models';

const ALUMNO: StudentListItem = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Sofía',
  fatherLastName: 'Pérez',
  motherLastName: 'López',
  curp: 'ABCD123456HDFRRS01',
  gender: 1 as any,
  birthDate: '2018-05-10',
  status: 1 as any,
  schoolId: '1',
  groupId: '10',
  schoolYearId: '2026'
};

describe('PsychoeducationalAssessmentWizard', () => {
  function setup(overrides: {
    idParam?: string;
    psicologia?: Partial<PsicologiaService>;
    psycho?: Partial<PsychoService>;
  } = {}) {
    const createAssessment = vi.fn(() => of({ data: 55 }));
    const updateAssessment = vi.fn(() => of({ data: { id: 55 } }));
    const syncBaps = vi.fn(() => of({ data: {} }));
    const syncCollaborators = vi.fn(() => of({ data: {} }));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(overrides.idParam ? { id: overrides.idParam } : {}) } }
        },
        {
          provide: PsicologiaService,
          useValue: {
            getSchoolYears: () => of([{ id: '2026', name: '2026-2027', isActive: true } as any]),
            getStudents: () => of([ALUMNO]),
            getGroups: () => of([{ id: '10', name: '1° A', grade: 1, schoolId: 1 } as any]),
            ...overrides.psicologia
          }
        },
        {
          provide: PsychoService,
          useValue: {
            createAssessment,
            updateAssessment,
            syncBaps,
            syncCollaborators,
            getAssessment: () => of({
              id: 55, alumnoId: ALUMNO.id, studentName: 'Sofía Pérez', cicloId: 2026,
              estado: 'BORRADOR', areasEvaluar: ['Cognitiva'], instrumentosAplicar: ['WISC-V'],
              motivoEvaluacion: 'Seguimiento', instrumentosDetalle: 'WISC-V aplicado',
              interpretacionResultados: '', conductaEvaluacion: '', conclusiones: ''
            } as any),
            getBaps: () => of([{ tipoBap: 'Actitudinal', contexto: 'Aula', indicadorInclusion: 'Apoyo', descripcion: 'Nota' }]),
            getCollaborators: () => of([{ nombreExterno: 'Mtra. Ana', rolColaborador: 'Docente' }]),
            ...overrides.psycho
          }
        }
      ]
    });

    const fixture = TestBed.createComponent(PsychoeducationalAssessmentWizard);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, createAssessment, updateAssessment, syncBaps, syncCollaborators, navigateSpy };
  }

  it('valida los campos requeridos por paso antes de avanzar', () => {
    const { component } = setup();
    expect(component.isStepValid(1)).toBe(false);

    component.form.curp = ALUMNO.curp!;
    component.findStudentByCurp();
    component.form.motivoEvaluacion = 'Valoración inicial';
    component.toggleSelection(component.form.areasEvaluar, 'Cognitiva');
    component.toggleSelection(component.form.instrumentosAplicar, 'WISC-V');
    expect(component.isStepValid(1)).toBe(true);

    component.nextStep();
    expect(component.currentStep).toBe(2);
    expect(component.isStepValid(2)).toBe(false);
    component.form.instrumentosDetalle = 'Aplicación completa de subpruebas.';
    expect(component.isStepValid(2)).toBe(true);
  });

  it('muestra mensaje cuando el CURP no corresponde a un alumno del ámbito', () => {
    const { component } = setup({
      psicologia: { getStudents: () => of([]) }
    });
    component.form.curp = 'ZZZZ123456HDFRRS99';
    component.findStudentByCurp();
    expect(component.selectedStudent).toBeNull();
    expect(component.studentError).toContain('No se encontró');
  });

  it('crea la evaluación y sincroniza BAP y colaboradores antes de regresar al panel', () => {
    const { component, createAssessment, syncBaps, syncCollaborators, navigateSpy } = setup();
    component.form.curp = ALUMNO.curp!;
    component.findStudentByCurp();
    component.form.motivoEvaluacion = 'Atención';
    component.form.areasEvaluar = ['Cognitiva'];
    component.form.instrumentosAplicar = ['WISC-V'];
    component.form.instrumentosDetalle = 'Detalle';
    component.form.interpretacionResultados = 'Interpretación';
    component.form.conductaEvaluacion = 'Colaboradora';
    component.form.conclusiones = 'Conclusiones finales';
    component.addBapRow();
    component.bapRows[0].tipoBap = 'Pedagógica';
    component.addColaboradorRow();
    component.colaboradorRows[0].nombreExterno = 'Especialista';

    component.save();

    expect(createAssessment).toHaveBeenCalledTimes(1);
    expect(syncBaps).toHaveBeenCalledWith(55, component.bapRows);
    expect(syncCollaborators).toHaveBeenCalledWith(55, component.colaboradorRows);
    expect(navigateSpy).toHaveBeenCalledWith(['/especialista']);
  });

  it('en modo edición carga los datos existentes y se ubica en el primer paso incompleto', () => {
    const { component } = setup({ idParam: '55' });
    expect(component.editingId).toBe(55);
    expect(component.form.motivoEvaluacion).toBe('Seguimiento');
    expect(component.bapRows.length).toBe(1);
    expect(component.colaboradorRows.length).toBe(1);
    expect(component.currentStep).toBe(3);
  });

  it('reporta error si falla el guardado sin perder el formulario', () => {
    const { component } = setup({
      psycho: { createAssessment: () => throwError(() => ({ error: { message: 'Error de validación' } })) }
    });
    component.selectedStudent = ALUMNO;
    component.form.conclusiones = 'Listo';
    component.save();
    expect(component.saving).toBe(false);
    expect(component.submitError).toBe('Error de validación');
  });
});
