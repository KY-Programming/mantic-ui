import { Component } from '@angular/core';
import { DividerComponent, DropdownComponent, DropdownGroupComponent, DropdownItemComponent, FillDirective, FlexComponent, InputComponent, SegmentComponent, TabComponent, TabGroupComponent } from '@mantic-ui/angular';
import { ExampleComponent } from '@mantic-ui/angular-doc';
import { HeaderComponent } from '../../components/header/header.component';
import { DemoData } from '../../helpers/demo-data';

@Component({
    selector: 'app-dropdown-example',
    imports: [HeaderComponent, TabGroupComponent, TabComponent, ExampleComponent, DropdownComponent, DropdownItemComponent, DropdownGroupComponent, HeaderComponent, SegmentComponent, DividerComponent, FillDirective, FlexComponent, InputComponent],
    templateUrl: './dropdown.component.html',
    styleUrls: ['./dropdown.component.scss']
})
export class DropdownExampleComponent {
    public value1?: number;

    public countries = DemoData.countries;

    public code1 = `<m-dropdown placeholder="Gender" [(value)]="value1">
  <m-dropdown-item [value]="1">Male</m-dropdown-item>
  <m-dropdown-item [value]="0">Female</m-dropdown-item>
</m-dropdown>`;

    public itemsCode = `// test.component.html
<m-dropdown [items]="countries" placeholder="Select Country" fluid search></m-dropdown>

// test.component.ts
import { DropdownValue } from '@mantic-ui/angular';
...
public countries: DropdownValue<string>[] = [
  { value: 'af', text: 'Afghanistan', icon: 'af flag' },
  ...
  { value: 'zw', text: 'Zimbabwe', icon: 'zw flag' }
];`;

    public onlyTextCode = `<m-dropdown [items]="countries" [filterValue]="false" search></m-dropdown>`;
    public onlyValueCode = `<m-dropdown [items]="countries" [filterText]="false" search></m-dropdown>`;
    public containsCode = `<m-dropdown [items]="countries" filterType="contains" search></m-dropdown>`;
    public readonly projectedSearchCode = `<m-dropdown placeholder="Select Country" fluid search [(value)]="value">
  @for (country of countries; track country.value) {
    <m-dropdown-item [value]="country.value">{{ country.text }}</m-dropdown-item>
  }
</m-dropdown>`;
    public projectedSearchValue?: string;
    public multiselectCode = `<m-dropdown [items]="countries" multiple fluid search></m-dropdown>`;
    public freetextCode = `<m-dropdown [(value)]="value" [items]="countries" fluid allowFreeText></m-dropdown>`;
    public freetextValue?: string;

    public dividerCode = `<m-dropdown selectFirst>
    <m-dropdown-item value="1">One</m-dropdown-item>
    <m-dropdown-item value="2">Two</m-dropdown-item>
    <m-divider></m-divider>
    <m-dropdown-item value="3">Three</m-dropdown-item>
    <m-dropdown-item value="4">Four</m-dropdown-item>
    <m-dropdown-item value="5">Five</m-dropdown-item>
</m-dropdown>`;

    public headerCode = `<m-dropdown selectFirst>
    <m-header icon="tags">Filter by tags</m-header>
    <m-dropdown-item value="1">One</m-dropdown-item>
    <m-dropdown-item value="2">Two</m-dropdown-item>
    <m-dropdown-item value="3">Three</m-dropdown-item>
    <m-dropdown-item value="4">Four</m-dropdown-item>
    <m-dropdown-item value="5">Five</m-dropdown-item>
</m-dropdown>`;

    public groupCode = `<m-dropdown selectFirst>
    <m-dropdown-group icon="check" label="Checked">
        <m-dropdown-item value="1">One</m-dropdown-item>
        <m-dropdown-item value="2">Two</m-dropdown-item>
    </m-dropdown-group>
    <m-dropdown-group icon="tags" label="Tags">
        <m-dropdown-item value="3">Three</m-dropdown-item>
        <m-dropdown-item value="4">Four</m-dropdown-item>
        <m-dropdown-item value="5">Five</m-dropdown-item>
    </m-dropdown-group>
</m-dropdown>`;

    public readonly attachedCode = `<m-flex>
  <m-dropdown attachedLeft selectFirst>
    <m-dropdown-item value="http">http://</m-dropdown-item>
    <m-dropdown-item value="https">https://</m-dropdown-item>
  </m-dropdown>
  <m-input attachedRight placeholder="mysite.com" />
</m-flex>`;
    public readonly disabledCode = `<m-dropdown disabled selectFirst>
  <m-dropdown-item value="1">One</m-dropdown-item>
  <m-dropdown-item value="2">Two</m-dropdown-item>
</m-dropdown>`;
    public readonly readonlyCode = `<m-dropdown readonly selectFirst>
  <m-dropdown-item value="1">One</m-dropdown-item>
  <m-dropdown-item value="2">Two</m-dropdown-item>
</m-dropdown>`;
    public readonly inverted = `<m-dropdown inverted></m-dropdown>`;

    protected valueChangeEventCode = `<m-dropdown (valueChange)="onValueChange($event)" />`;
    protected valueChangeEventLog: string[] = [];

    protected onValueChange(value: unknown): void {
        this.valueChangeEventLog.push(`Value was changed to ${value}`);
    }
}
