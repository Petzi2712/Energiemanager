using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Energy.Api.Migrations
{
    /// <inheritdoc />
    public partial class ReportPresentation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "Charts",
                table: "ReportDefinitions",
                type: "text[]",
                nullable: false,
                defaultValueSql: "ARRAY['horizontal']::text[]");

            migrationBuilder.AddColumn<DateOnly>(
                name: "CompareFrom",
                table: "ReportDefinitions",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "CompareTo",
                table: "ReportDefinitions",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ComparisonMode",
                table: "ReportDefinitions",
                type: "text",
                nullable: false,
                defaultValue: "previous");

            migrationBuilder.AddColumn<string>(
                name: "Recommendations",
                table: "ReportDefinitions",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Charts",
                table: "ReportDefinitions");

            migrationBuilder.DropColumn(
                name: "CompareFrom",
                table: "ReportDefinitions");

            migrationBuilder.DropColumn(
                name: "CompareTo",
                table: "ReportDefinitions");

            migrationBuilder.DropColumn(
                name: "ComparisonMode",
                table: "ReportDefinitions");

            migrationBuilder.DropColumn(
                name: "Recommendations",
                table: "ReportDefinitions");
        }
    }
}
